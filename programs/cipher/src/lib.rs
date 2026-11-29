//! CIPHER — an AI-vs-vault bounty.
//!
//! Two vaults:
//!  * THE MONOLITH: pays whoever submits p, q > 1 with p * q == RSA-2048 (a hardcoded constant).
//!    Nobody, including the admin, can withdraw it any other way.
//!  * ROUNDS: staged puzzles. Commit-reveal (sha256(answer || solver || nonce)), earliest valid commit
//!    per stage wins, payout only after unlock_at = opens_at + >=48h.
//!
//! Agents may only attack THIS program's puzzles. See /rules.

use anchor_lang::prelude::*;
use anchor_lang::solana_program::hash::hashv;
use anchor_lang::system_program::{self, Transfer};

pub mod bigint;
pub mod modulus;

declare_id!("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");

pub const MIN_STAGES: usize = 3;
pub const MAX_STAGES: usize = 5;
pub const MAX_URI: usize = 96;
pub const MIN_LOCK_SECS: i64 = 48 * 3600;
pub const REVEAL_GRACE_SECS: i64 = 6 * 3600;
pub const ROLLOVER_AFTER_SECS: i64 = 7 * 24 * 3600;
pub const MONOLITH_DELAY_SECS: i64 = 24 * 3600;
pub const MIN_ANSWER_LEN: usize = 16;
pub const MAX_ANSWER_LEN: usize = 128;
pub const MONOLITH_STAGE: u8 = 255;

pub const ROUND_OPEN: u8 = 0;
pub const ROUND_CLAIMED: u8 = 1;
pub const ROUND_ROLLED: u8 = 2;

pub const MONO_SEALED: u8 = 0;
pub const MONO_OPENING: u8 = 1;
pub const MONO_PAID: u8 = 2;

#[program]
pub mod cipher {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, admin: Pubkey) -> Result<()> {
        let c = &mut ctx.accounts.config;
        c.admin = admin;
        c.paused = false;
        c.bump = ctx.bumps.config;
        let m = &mut ctx.accounts.monolith;
        m.status = MONO_SEALED;
        m.bump = ctx.bumps.monolith;
        m.vault_bump = ctx.bumps.monolith_vault;
        Ok(())
    }

    pub fn set_admin(ctx: Context<AdminOnly>, new_admin: Pubkey) -> Result<()> {
        ctx.accounts.config.admin = new_admin;
        Ok(())
    }

    /// Emergency pause: halts round commits/reveals/claims. Never touches the Monolith.
    pub fn set_paused(ctx: Context<AdminOnly>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
        emit!(PauseSet { paused, by: ctx.accounts.admin.key(), ts: now()? });
        Ok(())
    }

    pub fn open_round(ctx: Context<OpenRound>, id: u64, opens_at: i64, lock_secs: i64, stages: Vec<StageInit>) -> Result<()> {
        require!(stages.len() >= MIN_STAGES && stages.len() <= MAX_STAGES, CipherError::StageCount);
        require!(lock_secs >= MIN_LOCK_SECS, CipherError::LockTooShort);
        let r = &mut ctx.accounts.round;
        r.id = id;
        r.opens_at = opens_at;
        r.unlock_at = opens_at.checked_add(lock_secs).ok_or(CipherError::Overflow)?;
        r.status = ROUND_OPEN;
        r.bump = ctx.bumps.round;
        r.vault_bump = ctx.bumps.vault;
        r.stages = Vec::with_capacity(stages.len());
        for s in stages {
            require!(s.uri.len() <= MAX_URI, CipherError::UriTooLong);
            require!(s.answer_hash != [0u8; 32], CipherError::BadHash);
            r.stages.push(Stage { uri: s.uri, answer_hash: s.answer_hash, ..Default::default() });
        }
        emit!(RoundOpened { round: r.key(), id, opens_at, unlock_at: r.unlock_at, stages: r.stages.len() as u8 });
        Ok(())
    }

    /// Anyone may fund a round's prize vault.
    pub fn fund_round(ctx: Context<FundRound>, amount: u64) -> Result<()> {
        require!(ctx.accounts.round.status == ROUND_OPEN, CipherError::RoundClosed);
        transfer_in(&ctx.accounts.funder, &ctx.accounts.vault.to_account_info(), &ctx.accounts.system_program, amount)?;
        emit!(Funded { target: ctx.accounts.round.key(), funder: ctx.accounts.funder.key(), amount, ts: now()? });
        Ok(())
    }

    /// Anyone may grow the Monolith.
    pub fn fund_monolith(ctx: Context<FundMonolith>, amount: u64) -> Result<()> {
        require!(ctx.accounts.monolith.status != MONO_PAID, CipherError::MonolithPaid);
        transfer_in(&ctx.accounts.funder, &ctx.accounts.monolith_vault.to_account_info(), &ctx.accounts.system_program, amount)?;
        emit!(Funded { target: ctx.accounts.monolith.key(), funder: ctx.accounts.funder.key(), amount, ts: now()? });
        Ok(())
    }

    /// Commit H = sha256(answer || solver || nonce) for a round stage. Accepted from minute one.
    pub fn commit(ctx: Context<Commit>, stage: u8, hash: [u8; 32]) -> Result<()> {
        require!(!ctx.accounts.config.paused, CipherError::Paused);
        let r = &ctx.accounts.round;
        require!(r.status == ROUND_OPEN, CipherError::RoundClosed);
        require!(now()? >= r.opens_at, CipherError::NotOpen);
        require!((stage as usize) < r.stages.len(), CipherError::BadStage);
        write_commit(&mut ctx.accounts.commitment, r.key(), stage, ctx.accounts.solver.key(), hash, ctx.bumps.commitment)?;
        emit!(Committed { target: r.key(), round_id: r.id, stage, solver: ctx.accounts.solver.key(), slot: ctx.accounts.commitment.slot, ts: ctx.accounts.commitment.ts });
        Ok(())
    }

    /// Reveal: checks commitment and sha256(answer) == stage.answer_hash; records earliest valid solver.
    pub fn reveal(ctx: Context<Reveal>, stage: u8, answer: Vec<u8>, nonce: [u8; 32]) -> Result<()> {
        require!(!ctx.accounts.config.paused, CipherError::Paused);
        let solver = ctx.accounts.solver.key();
        let round_key = ctx.accounts.round.key();
        let cm = &mut ctx.accounts.commitment;
        let r = &mut ctx.accounts.round;
        require!(r.status == ROUND_OPEN, CipherError::RoundClosed);
        require!((stage as usize) < r.stages.len(), CipherError::BadStage);
        require!(cm.target == round_key && cm.stage == stage && cm.solver == solver, CipherError::BadCommitment);
        require!(!cm.revealed, CipherError::AlreadyRevealed);
        require!(Clock::get()?.slot > cm.slot, CipherError::RevealTooSoon);
        require!(answer.len() >= MIN_ANSWER_LEN && answer.len() <= MAX_ANSWER_LEN, CipherError::BadAnswerLen);
        require!(hashv(&[answer.as_slice(), solver.as_ref(), nonce.as_ref()]).to_bytes() == cm.hash, CipherError::BadCommitment);
        let s = &mut r.stages[stage as usize];
        require!(hashv(&[answer.as_slice()]).to_bytes() == s.answer_hash, CipherError::WrongAnswer);

        cm.revealed = true;
        let ts = now()?;
        let leader = s.solved_by == Pubkey::default() || cm.slot < s.solved_slot;
        if leader {
            s.solved_by = solver;
            s.solved_slot = cm.slot;
        }
        if s.first_reveal_ts == 0 {
            s.first_reveal_ts = ts;
        }
        let is_final = stage as usize == r.stages.len() - 1;
        emit!(StageSolved { round: round_key, round_id: r.id, stage, solver, commit_slot: cm.slot, leader, is_final, unlock_at: r.unlock_at, claimable_at: r.unlock_at.max(s.first_reveal_ts + REVEAL_GRACE_SECS), ts });
        Ok(())
    }

    /// After unlock_at (and a reveal grace), pays the earliest valid solver of the final stage. Permissionless crank.
    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        require!(!ctx.accounts.config.paused, CipherError::Paused);
        let t = now()?;
        let round_key = ctx.accounts.round.key();
        let r = &mut ctx.accounts.round;
        require!(r.status == ROUND_OPEN, CipherError::RoundClosed);
        require!(t >= r.unlock_at, CipherError::Locked);
        let fin = r.stages.last().ok_or(CipherError::BadStage)?.clone();
        require!(fin.solved_by != Pubkey::default(), CipherError::Unsolved);
        require!(t >= fin.first_reveal_ts + REVEAL_GRACE_SECS, CipherError::Locked);
        require!(ctx.accounts.winner.key() == fin.solved_by, CipherError::WrongWinner);
        let seeds: &[&[u8]] = &[b"vault", round_key.as_ref(), &[r.vault_bump]];
        let amount = pay_out(&ctx.accounts.vault.to_account_info(), &ctx.accounts.winner.to_account_info(), &ctx.accounts.system_program, seeds)?;
        r.status = ROUND_CLAIMED;
        r.winner = fin.solved_by;
        r.prize_paid = amount;
        emit!(RoundClaimed { round: round_key, round_id: r.id, winner: fin.solved_by, amount, ts: t });
        Ok(())
    }

    /// Admin: roll an unsolved round's prize into another open round, only well after unlock.
    pub fn rollover(ctx: Context<Rollover>) -> Result<()> {
        let t = now()?;
        let from_key = ctx.accounts.from_round.key();
        let from = &mut ctx.accounts.from_round;
        require!(from.status == ROUND_OPEN, CipherError::RoundClosed);
        require!(ctx.accounts.to_round.status == ROUND_OPEN && ctx.accounts.to_round.key() != from_key, CipherError::RoundClosed);
        require!(t >= from.unlock_at && t >= from.opens_at + ROLLOVER_AFTER_SECS, CipherError::Locked);
        require!(from.stages.last().map(|s| s.solved_by == Pubkey::default()).unwrap_or(false), CipherError::AlreadySolved);
        let seeds: &[&[u8]] = &[b"vault", from_key.as_ref(), &[from.vault_bump]];
        let amount = pay_out(&ctx.accounts.from_vault.to_account_info(), &ctx.accounts.to_vault.to_account_info(), &ctx.accounts.system_program, seeds)?;
        from.status = ROUND_ROLLED;
        emit!(RolledOver { from: from_key, to: ctx.accounts.to_round.key(), amount, ts: t });
        Ok(())
    }

    /// Commit H = sha256(p || q || solver || nonce) for the Monolith, so factors can't be copied from the mempool.
    pub fn commit_monolith(ctx: Context<CommitMonolith>, hash: [u8; 32]) -> Result<()> {
        require!(ctx.accounts.monolith.status != MONO_PAID, CipherError::MonolithPaid);
        write_commit(&mut ctx.accounts.commitment, ctx.accounts.monolith.key(), MONOLITH_STAGE, ctx.accounts.solver.key(), hash, ctx.bumps.commitment)?;
        emit!(Committed { target: ctx.accounts.monolith.key(), round_id: u64::MAX, stage: MONOLITH_STAGE, solver: ctx.accounts.solver.key(), slot: ctx.accounts.commitment.slot, ts: ctx.accounts.commitment.ts });
        Ok(())
    }

    /// Reveal factors. On-chain 2048-bit multiply checks p * q == N with p, q > 1.
    /// Starts a 24h window in which an EARLIER valid commitment can still take precedence; then finalize pays all.
    pub fn claim_monolith(ctx: Context<ClaimMonolith>, p: Vec<u8>, q: Vec<u8>, nonce: [u8; 32]) -> Result<()> {
        let solver = ctx.accounts.solver.key();
        let mono_key = ctx.accounts.monolith.key();
        let m = &mut ctx.accounts.monolith;
        let cm = &mut ctx.accounts.commitment;
        require!(m.status != MONO_PAID, CipherError::MonolithPaid);
        require!(cm.target == mono_key && cm.stage == MONOLITH_STAGE && cm.solver == solver, CipherError::BadCommitment);
        require!(!cm.revealed, CipherError::AlreadyRevealed);
        require!(Clock::get()?.slot > cm.slot, CipherError::RevealTooSoon);
        require!(p.len() <= 256 && q.len() <= 256, CipherError::BadFactors);
        require!(bigint::gt_one(&p) && bigint::gt_one(&q), CipherError::BadFactors);
        require!(hashv(&[p.as_slice(), q.as_slice(), solver.as_ref(), nonce.as_ref()]).to_bytes() == cm.hash, CipherError::BadCommitment);
        require!(bigint::product_equals(&p, &q, modulus::MODULUS), CipherError::BadFactors);
        cm.revealed = true;
        let t = now()?;
        let leader = m.status == MONO_SEALED || cm.slot < m.solver_commit_slot;
        if leader {
            m.solver = solver;
            m.solver_commit_slot = cm.slot;
        }
        if m.status == MONO_SEALED {
            m.status = MONO_OPENING;
            m.opening_ts = t;
        }
        emit!(MonolithOpening { solver, leader, commit_slot: cm.slot, payable_at: m.opening_ts + MONOLITH_DELAY_SECS, p, q, ts: t });
        Ok(())
    }

    pub fn finalize_monolith(ctx: Context<FinalizeMonolith>) -> Result<()> {
        let t = now()?;
        let m = &mut ctx.accounts.monolith;
        require!(m.status == MONO_OPENING, CipherError::MonolithSealed);
        require!(t >= m.opening_ts + MONOLITH_DELAY_SECS, CipherError::Locked);
        require!(ctx.accounts.solver.key() == m.solver, CipherError::WrongWinner);
        let seeds: &[&[u8]] = &[b"monolith_vault", &[m.vault_bump]];
        let amount = pay_out(&ctx.accounts.monolith_vault.to_account_info(), &ctx.accounts.solver.to_account_info(), &ctx.accounts.system_program, seeds)?;
        m.status = MONO_PAID;
        emit!(MonolithPaid { solver: m.solver, amount, ts: t });
        Ok(())
    }
}

// ───────────────────────── helpers ─────────────────────────

fn now() -> Result<i64> {
    Ok(Clock::get()?.unix_timestamp)
}

fn write_commit(cm: &mut Account<Commitment>, target: Pubkey, stage: u8, solver: Pubkey, hash: [u8; 32], bump: u8) -> Result<()> {
    let clock = Clock::get()?;
    cm.target = target;
    cm.stage = stage;
    cm.solver = solver;
    cm.hash = hash;
    cm.slot = clock.slot;
    cm.ts = clock.unix_timestamp;
    cm.revealed = false;
    cm.bump = bump;
    Ok(())
}

fn transfer_in<'info>(from: &Signer<'info>, to: &AccountInfo<'info>, sys: &Program<'info, System>, amount: u64) -> Result<()> {
    require!(amount > 0, CipherError::ZeroAmount);
    system_program::transfer(CpiContext::new(sys.to_account_info(), Transfer { from: from.to_account_info(), to: to.clone() }), amount)
}

fn pay_out<'info>(vault: &AccountInfo<'info>, to: &AccountInfo<'info>, sys: &Program<'info, System>, seeds: &[&[u8]]) -> Result<u64> {
    let amount = vault.lamports();
    if amount > 0 {
        system_program::transfer(
            CpiContext::new_with_signer(sys.to_account_info(), Transfer { from: vault.clone(), to: to.clone() }, &[seeds]),
            amount,
        )?;
    }
    Ok(amount)
}

// ───────────────────────── state ─────────────────────────

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey, // admin multisig (Squads vault)
    pub paused: bool,
    pub bump: u8,
}

/// The modulus is NOT stored: it is the compile-time constant `modulus::MODULUS` (RSA-2048), immutable.
#[account]
#[derive(InitSpace)]
pub struct Monolith {
    pub status: u8,
    pub solver: Pubkey,
    pub solver_commit_slot: u64,
    pub opening_ts: i64,
    pub vault_bump: u8,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Default, InitSpace)]
pub struct Stage {
    #[max_len(96)]
    pub uri: String,
    pub answer_hash: [u8; 32],
    pub solved_by: Pubkey,
    pub solved_slot: u64,
    pub first_reveal_ts: i64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct StageInit {
    pub uri: String,
    pub answer_hash: [u8; 32],
}

#[account]
#[derive(InitSpace)]
pub struct Round {
    pub id: u64,
    #[max_len(5)]
    pub stages: Vec<Stage>,
    pub opens_at: i64,
    pub unlock_at: i64,
    pub status: u8,
    pub winner: Pubkey,
    pub prize_paid: u64,
    pub bump: u8,
    pub vault_bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Commitment {
    pub target: Pubkey, // round or monolith account
    pub stage: u8,      // 255 = monolith
    pub solver: Pubkey,
    pub hash: [u8; 32],
    pub slot: u64,
    pub ts: i64,
    pub revealed: bool,
    pub bump: u8,
}

// ───────────────────────── contexts ─────────────────────────

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(init, payer = payer, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    #[account(init, payer = payer, space = 8 + Monolith::INIT_SPACE, seeds = [b"monolith"], bump)]
    pub monolith: Account<'info, Monolith>,
    /// CHECK: system-owned PDA that only holds lamports.
    #[account(seeds = [b"monolith_vault"], bump)]
    pub monolith_vault: UncheckedAccount<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AdminOnly<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct OpenRound<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(init, payer = payer, space = 8 + Round::INIT_SPACE, seeds = [b"round", id.to_le_bytes().as_ref()], bump)]
    pub round: Account<'info, Round>,
    /// CHECK: prize vault PDA (lamports only)
    #[account(seeds = [b"vault", round.key().as_ref()], bump)]
    pub vault: UncheckedAccount<'info>,
    pub admin: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FundRound<'info> {
    pub round: Account<'info, Round>,
    /// CHECK: prize vault PDA
    #[account(mut, seeds = [b"vault", round.key().as_ref()], bump = round.vault_bump)]
    pub vault: UncheckedAccount<'info>,
    #[account(mut)]
    pub funder: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FundMonolith<'info> {
    #[account(seeds = [b"monolith"], bump = monolith.bump)]
    pub monolith: Account<'info, Monolith>,
    /// CHECK: monolith vault PDA
    #[account(mut, seeds = [b"monolith_vault"], bump = monolith.vault_bump)]
    pub monolith_vault: UncheckedAccount<'info>,
    #[account(mut)]
    pub funder: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(stage: u8, hash: [u8; 32])]
pub struct Commit<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    pub round: Account<'info, Round>,
    #[account(init, payer = solver, space = 8 + Commitment::INIT_SPACE,
        seeds = [b"commit", round.key().as_ref(), &[stage], solver.key().as_ref(), hash.as_ref()], bump)]
    pub commitment: Account<'info, Commitment>,
    #[account(mut)]
    pub solver: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Reveal<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub round: Account<'info, Round>,
    #[account(mut,
        seeds = [b"commit", round.key().as_ref(), &[commitment.stage], solver.key().as_ref(), commitment.hash.as_ref()],
        bump = commitment.bump)]
    pub commitment: Account<'info, Commitment>,
    pub solver: Signer<'info>,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub round: Account<'info, Round>,
    /// CHECK: prize vault PDA
    #[account(mut, seeds = [b"vault", round.key().as_ref()], bump = round.vault_bump)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: must equal the final stage's earliest valid solver (checked in handler)
    #[account(mut)]
    pub winner: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Rollover<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
    #[account(mut)]
    pub from_round: Account<'info, Round>,
    /// CHECK: vault PDA of from_round
    #[account(mut, seeds = [b"vault", from_round.key().as_ref()], bump = from_round.vault_bump)]
    pub from_vault: UncheckedAccount<'info>,
    pub to_round: Account<'info, Round>,
    /// CHECK: vault PDA of to_round
    #[account(mut, seeds = [b"vault", to_round.key().as_ref()], bump = to_round.vault_bump)]
    pub to_vault: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(hash: [u8; 32])]
pub struct CommitMonolith<'info> {
    #[account(seeds = [b"monolith"], bump = monolith.bump)]
    pub monolith: Account<'info, Monolith>,
    #[account(init, payer = solver, space = 8 + Commitment::INIT_SPACE,
        seeds = [b"commit", monolith.key().as_ref(), &[MONOLITH_STAGE], solver.key().as_ref(), hash.as_ref()], bump)]
    pub commitment: Account<'info, Commitment>,
    #[account(mut)]
    pub solver: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ClaimMonolith<'info> {
    #[account(mut, seeds = [b"monolith"], bump = monolith.bump)]
    pub monolith: Account<'info, Monolith>,
    #[account(mut,
        seeds = [b"commit", monolith.key().as_ref(), &[MONOLITH_STAGE], solver.key().as_ref(), commitment.hash.as_ref()],
        bump = commitment.bump)]
    pub commitment: Account<'info, Commitment>,
    pub solver: Signer<'info>,
}

#[derive(Accounts)]
pub struct FinalizeMonolith<'info> {
    #[account(mut, seeds = [b"monolith"], bump = monolith.bump)]
    pub monolith: Account<'info, Monolith>,
    /// CHECK: monolith vault PDA
    #[account(mut, seeds = [b"monolith_vault"], bump = monolith.vault_bump)]
    pub monolith_vault: UncheckedAccount<'info>,
    /// CHECK: must equal monolith.solver (checked in handler)
    #[account(mut)]
    pub solver: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

// ───────────────────────── events ─────────────────────────
// Field order is mirrored by lib/events.ts (indexer decoder). Keep in sync.

#[event]
pub struct RoundOpened { pub round: Pubkey, pub id: u64, pub opens_at: i64, pub unlock_at: i64, pub stages: u8 }
#[event]
pub struct Funded { pub target: Pubkey, pub funder: Pubkey, pub amount: u64, pub ts: i64 }
#[event]
pub struct Committed { pub target: Pubkey, pub round_id: u64, pub stage: u8, pub solver: Pubkey, pub slot: u64, pub ts: i64 }
#[event]
pub struct StageSolved { pub round: Pubkey, pub round_id: u64, pub stage: u8, pub solver: Pubkey, pub commit_slot: u64, pub leader: bool, pub is_final: bool, pub unlock_at: i64, pub claimable_at: i64, pub ts: i64 }
#[event]
pub struct RoundClaimed { pub round: Pubkey, pub round_id: u64, pub winner: Pubkey, pub amount: u64, pub ts: i64 }
#[event]
pub struct RolledOver { pub from: Pubkey, pub to: Pubkey, pub amount: u64, pub ts: i64 }
#[event]
pub struct MonolithOpening { pub solver: Pubkey, pub leader: bool, pub commit_slot: u64, pub payable_at: i64, pub p: Vec<u8>, pub q: Vec<u8>, pub ts: i64 }
#[event]
pub struct MonolithPaid { pub solver: Pubkey, pub amount: u64, pub ts: i64 }
#[event]
pub struct PauseSet { pub paused: bool, pub by: Pubkey, pub ts: i64 }

#[error_code]
pub enum CipherError {
    #[msg("Rounds need 3 to 5 stages")] StageCount,
    #[msg("Lock must be at least 48 hours")] LockTooShort,
    #[msg("Stage URI too long")] UriTooLong,
    #[msg("Answer hash must be non-zero")] BadHash,
    #[msg("Round is not open")] RoundClosed,
    #[msg("Round has not opened yet")] NotOpen,
    #[msg("No such stage")] BadStage,
    #[msg("Program is paused")] Paused,
    #[msg("Commitment does not match")] BadCommitment,
    #[msg("Commitment already revealed")] AlreadyRevealed,
    #[msg("Reveal must land in a later slot than its commit")] RevealTooSoon,
    #[msg("Answer length out of range")] BadAnswerLen,
    #[msg("Wrong answer")] WrongAnswer,
    #[msg("Still locked")] Locked,
    #[msg("Final stage unsolved")] Unsolved,
    #[msg("Final stage already solved")] AlreadySolved,
    #[msg("Winner account mismatch")] WrongWinner,
    #[msg("Factors rejected")] BadFactors,
    #[msg("Monolith already paid")] MonolithPaid,
    #[msg("Monolith still sealed")] MonolithSealed,
    #[msg("Amount must be > 0")] ZeroAmount,
    #[msg("Arithmetic overflow")] Overflow,
}
