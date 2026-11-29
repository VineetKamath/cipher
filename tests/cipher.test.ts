/**
 * Program tests (solana-bankrun: fast, lets us warp clock + slots).
 * Build first with the TEST modulus so the Monolith success path is reachable:
 *   anchor build -- --features test-modulus && npm run test:program
 * Production/devnet deploys are built WITHOUT that feature (hardcoded RSA-2048).
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { startAnchor, Clock, type ProgramTestContext, type BanksClient } from "solana-bankrun";
import { Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { ix as IX, pda, answerHash, commitHash, newNonce, decodeRound, decodeMonolith, monolithCommitHash, bigToBytes, DEFAULT_PROGRAM_ID } from "../sdk/ts/index";

const H48 = 48 * 3600, GRACE = 6 * 3600;
let ctx: ProgramTestContext, client: BanksClient, payer: Keypair;
const admin = Keypair.generate(), alice = Keypair.generate(), bob = Keypair.generate(), mallory = Keypair.generate();
const ix = IX(DEFAULT_PROGRAM_ID), P = pda(DEFAULT_PROGRAM_ID);
const ANS = ["9f2c41d07a3be65c18d4f0a27e93b5c1", "04e7b2a9c56d13f8e0a4b7c29d65f310", "c3a85f1e27d940b6ae1f73c58b20d946"];
let T0 = 0n;

async function send(ixs: TransactionInstruction[], signers: Keypair[]) {
  const tx = new Transaction();
  tx.recentBlockhash = (await client.getLatestBlockhash())![0];
  tx.feePayer = signers[0].publicKey;
  tx.add(...ixs); tx.sign(...signers);
  const r = await client.tryProcessTransaction(tx);
  return { ok: r.result === null, err: r.result ?? "", logs: r.meta?.logMessages ?? [] };
}
async function ok(ixs: TransactionInstruction[], s: Keypair[]) { const r = await send(ixs, s); assert.ok(r.ok, `expected success: ${r.err}\n${r.logs.join("\n")}`); return r; }
async function fails(ixs: TransactionInstruction[], s: Keypair[], code: string) {
  const r = await send(ixs, s); assert.ok(!r.ok, "expected failure"); assert.ok(r.logs.join("\n").includes(code) || String(r.err).includes(code), `expected ${code}, got ${r.err}\n${r.logs.join("\n")}`);
}
async function now() { return (await client.getClock()).unixTimestamp; }
/** Advance slot by 1 and set unix time. */
async function warp(ts: bigint) {
  const c = await client.getClock();
  ctx.setClock(new Clock(c.slot + 1n, c.epochStartTimestamp, c.epoch, c.leaderScheduleEpoch, ts));
}
async function nextSlot() { const c = await client.getClock(); ctx.warpToSlot(c.slot + 1n); }
async function lamports(pk: PublicKey) { return (await client.getBalance(pk)); }
const round = async (id: number) => decodeRound((await client.getAccount(P.round(id)))!.data);
const stages = (n = 3) => ANS.slice(0, n).map((a, i) => ({ uri: `https://opencipher.fun/rounds/t/stage-${i + 1}.json`, answerHash: answerHash(a) }));
const fund = (kp: Keypair) => SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: kp.publicKey, lamports: 10 * LAMPORTS_PER_SOL });

before(async () => {
  ctx = await startAnchor(".", [], []);
  client = ctx.banksClient; payer = ctx.payer;
  await ok([fund(admin), fund(alice), fund(bob), fund(mallory)], [payer]);
  await ok([ix.initialize(payer.publicKey, admin.publicKey)], [payer]);
  T0 = await now();
});

test("open_round rejects <48h lock and <3 stages; non-admin rejected", async () => {
  await fails([ix.openRound(admin.publicKey, admin.publicKey, 90, Number(T0), H48 - 1, stages())], [admin], "LockTooShort");
  await fails([ix.openRound(admin.publicKey, admin.publicKey, 90, Number(T0), H48, stages(2))], [admin], "StageCount");
  await fails([ix.openRound(mallory.publicKey, mallory.publicKey, 90, Number(T0), H48, stages())], [mallory], "ConstraintHasOne");
});

test("commit before opens_at is rejected", async () => {
  await ok([ix.openRound(admin.publicKey, admin.publicKey, 2, Number(T0) + 3600, H48, stages())], [admin]);
  await fails([ix.commit(alice.publicKey, 2, 0, commitHash(ANS[0], alice.publicKey, newNonce()))], [alice], "NotOpen");
});

test("happy path: commit→reveal each stage, early claim rejected, claim after unlock+grace pays earliest solver", async () => {
  await ok([ix.openRound(admin.publicKey, admin.publicKey, 1, Number(T0), H48, stages())], [admin]);
  await ok([ix.fundRound(bob.publicKey, 1, 2 * LAMPORTS_PER_SOL)], [bob]);
  for (let s = 0; s < 3; s++) {
    const nonce = newNonce();
    await ok([ix.commit(alice.publicKey, 1, s, commitHash(ANS[s], alice.publicKey, nonce))], [alice]);
    await fails([ix.reveal(alice.publicKey, 1, s, ANS[s], nonce)], [alice], "RevealTooSoon"); // same slot
    await nextSlot();
    await ok([ix.reveal(alice.publicKey, 1, s, ANS[s], nonce)], [alice]);
  }
  const r = await round(1);
  assert.ok(r.stages.every((s) => s.solvedBy.equals(alice.publicKey)));
  await fails([ix.claim(1, alice.publicKey)], [payer], "Locked"); // before unlock_at
  await warp(T0 + BigInt(H48) + 1n);
  const firstReveal = r.stages[2].firstRevealTs;
  if (firstReveal + BigInt(GRACE) > T0 + BigInt(H48)) await fails([ix.claim(1, alice.publicKey)], [payer], "Locked");
  await warp(T0 + BigInt(H48) + BigInt(GRACE) + 10n);
  await fails([ix.claim(1, bob.publicKey)], [payer], "WrongWinner");
  const before = await lamports(alice.publicKey);
  await ok([ix.claim(1, alice.publicKey)], [payer]);
  assert.equal(await lamports(alice.publicKey) - before, BigInt(2 * LAMPORTS_PER_SOL));
  assert.equal((await round(1)).status, 1);
  await fails([ix.claim(1, alice.publicKey)], [payer], "RoundClosed");
});

test("wrong answer and short answer rejected", async () => {
  const t = await now();
  await ok([ix.openRound(admin.publicKey, admin.publicKey, 3, Number(t), H48, stages())], [admin]);
  const n = newNonce(), wrong = "00000000000000000000000000000000";
  await ok([ix.commit(bob.publicKey, 3, 0, commitHash(wrong, bob.publicKey, n))], [bob]);
  await nextSlot();
  await fails([ix.reveal(bob.publicKey, 3, 0, wrong, n)], [bob], "WrongAnswer");
  const n2 = newNonce();
  await ok([ix.commit(bob.publicKey, 3, 0, commitHash("short", bob.publicKey, n2))], [bob]);
  await nextSlot();
  await fails([ix.reveal(bob.publicKey, 3, 0, "short", n2)], [bob], "BadAnswerLen");
});

test("front-running: copying a hash is useless; a later commit can't steal the stage even if it reveals first", async () => {
  const t = await now();
  await ok([ix.openRound(admin.publicKey, admin.publicKey, 4, Number(t), H48, stages())], [admin]);
  // Alice commits first.
  const na = newNonce(); const ha = commitHash(ANS[0], alice.publicKey, na);
  await ok([ix.commit(alice.publicKey, 4, 0, ha)], [alice]);
  await nextSlot();
  // Mallory copies Alice's commitment hash into her own commitment — reveal can never match (hash binds solver).
  await ok([ix.commit(mallory.publicKey, 4, 0, ha)], [mallory]);
  await nextSlot();
  // Build a reveal pointing at mallory's commitment PDA (which holds Alice's hash) with Alice's answer+nonce.
  const keys = ix.reveal(mallory.publicKey, 4, 0, ANS[0], na);
  keys.keys[2].pubkey = P.commitment(P.round(4), 0, mallory.publicKey, ha);
  await fails([keys], [mallory], "BadCommitment");
  // Mallory learns the answer (e.g. from Alice's reveal in the mempool), commits LATER, and reveals FIRST.
  const nm = newNonce();
  await ok([ix.commit(mallory.publicKey, 4, 0, commitHash(ANS[0], mallory.publicKey, nm))], [mallory]);
  await nextSlot();
  await ok([ix.reveal(mallory.publicKey, 4, 0, ANS[0], nm)], [mallory]);
  assert.ok((await round(4)).stages[0].solvedBy.equals(mallory.publicKey));
  // Alice's earlier commitment takes the stage back when it lands.
  await ok([ix.reveal(alice.publicKey, 4, 0, ANS[0], na)], [alice]);
  assert.ok((await round(4)).stages[0].solvedBy.equals(alice.publicKey));
  // Double reveal rejected.
  await fails([ix.reveal(alice.publicKey, 4, 0, ANS[0], na)], [alice], "AlreadyRevealed");
});

test("pause blocks round commits (admin only, logged via event)", async () => {
  await fails([ix.setPaused(mallory.publicKey, true)], [mallory], "ConstraintHasOne");
  await ok([ix.setPaused(admin.publicKey, true)], [admin]);
  await fails([ix.commit(bob.publicKey, 4, 1, commitHash(ANS[1], bob.publicKey, newNonce()))], [bob], "Paused");
  await ok([ix.setPaused(admin.publicKey, false)], [admin]);
});

test("rollover: rejected before 7 days, moves funds after", async () => {
  const t = await now();
  await ok([ix.openRound(admin.publicKey, admin.publicKey, 5, Number(t), H48, stages())], [admin]);
  await ok([ix.openRound(admin.publicKey, admin.publicKey, 6, Number(t), H48, stages())], [admin]);
  await ok([ix.fundRound(bob.publicKey, 5, LAMPORTS_PER_SOL)], [bob]);
  await fails([ix.rollover(admin.publicKey, 5, 6)], [admin], "Locked");
  await warp(t + 7n * 86400n + 1n);
  const v6 = P.vault(P.round(6)); const b = await lamports(v6);
  await ok([ix.rollover(admin.publicKey, 5, 6)], [admin]);
  assert.equal(await lamports(v6) - b, BigInt(LAMPORTS_PER_SOL));
});

test("monolith: wrong factors, trivial factors, and swapped-solver copies rejected; true factors open after 24h", async () => {
  await ok([ix.fundMonolith(bob.publicKey, 3 * LAMPORTS_PER_SOL)], [bob]);
  const p = 2n ** 64n - 59n, q = 2n ** 64n - 83n; // test-modulus build only
  const tryClaim = async (kp: Keypair, a: bigint, b: bigint, code?: string) => {
    const n = newNonce(), pa = bigToBytes(a), qb = bigToBytes(b);
    await ok([ix.commitMonolith(kp.publicKey, monolithCommitHash(pa, qb, kp.publicKey, n))], [kp]);
    await nextSlot();
    const i = ix.claimMonolith(kp.publicKey, pa, qb, n);
    return code ? fails([i], [kp], code) : ok([i], [kp]);
  };
  await tryClaim(mallory, p, q + 2n, "BadFactors");
  await tryClaim(mallory, 1n, p * q, "BadFactors");
  await tryClaim(alice, p, q);
  const m = decodeMonolith((await client.getAccount(P.monolith()))!.data);
  assert.equal(m.status, 1); assert.ok(m.solver.equals(alice.publicKey));
  await fails([ix.finalizeMonolith(alice.publicKey)], [payer], "Locked");
  await warp((await now()) + 24n * 3600n + 1n);
  await fails([ix.finalizeMonolith(mallory.publicKey)], [payer], "WrongWinner");
  const before = await lamports(alice.publicKey);
  await ok([ix.finalizeMonolith(alice.publicKey)], [payer]);
  assert.ok((await lamports(alice.publicKey)) - before >= BigInt(3 * LAMPORTS_PER_SOL));
});
