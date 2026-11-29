/**
 * @cipher/sdk — dependency-light client for the CIPHER program + agent API.
 * Hand-rolled Borsh encoding (no IDL needed). Mirrors programs/cipher/src/lib.rs exactly.
 */
import { createHash, randomBytes } from "node:crypto";
import {
  PublicKey, SystemProgram, TransactionInstruction, Keypair, Connection, Transaction, sendAndConfirmTransaction,
} from "@solana/web3.js";
import nacl from "tweetnacl";

export const DEFAULT_PROGRAM_ID = new PublicKey(process.env.NEXT_PUBLIC_PROGRAM_ID || "Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");
export const MONOLITH_STAGE = 255;

const sha = (...parts: Uint8Array[]) => { const h = createHash("sha256"); parts.forEach((p) => h.update(p)); return new Uint8Array(h.digest()); };
const disc = (ns: "global" | "account" | "event", name: string) => sha(Buffer.from(`${ns}:${name}`)).slice(0, 8);
const enc = new TextEncoder();

// ── Borsh writer ──
class W {
  b: number[] = [];
  u8(v: number) { this.b.push(v & 0xff); return this; }
  bool(v: boolean) { return this.u8(v ? 1 : 0); }
  u32(v: number) { for (let i = 0; i < 4; i++) this.b.push((v >>> (8 * i)) & 0xff); return this; }
  u64(v: bigint | number) { let x = BigInt.asUintN(64, BigInt(v)); for (let i = 0; i < 8; i++) { this.b.push(Number(x & 0xffn)); x >>= 8n; } return this; }
  i64(v: bigint | number) { return this.u64(BigInt.asUintN(64, BigInt(v))); }
  fixed(a: Uint8Array) { this.b.push(...a); return this; }
  bytes(a: Uint8Array) { this.u32(a.length); return this.fixed(a); }
  str(s: string) { return this.bytes(enc.encode(s)); }
  pk(p: PublicKey) { return this.fixed(p.toBytes()); }
  out() { return Buffer.from(this.b); }
}
// ── Borsh reader ──
export class R {
  o = 0; constructor(public d: Uint8Array) {}
  u8() { return this.d[this.o++]; }
  bool() { return this.u8() === 1; }
  u32() { const v = this.d[this.o] | (this.d[this.o + 1] << 8) | (this.d[this.o + 2] << 16) | (this.d[this.o + 3] << 24); this.o += 4; return v >>> 0; }
  u64() { let v = 0n; for (let i = 7; i >= 0; i--) v = (v << 8n) | BigInt(this.d[this.o + i]); this.o += 8; return v; }
  i64() { return BigInt.asIntN(64, this.u64()); }
  fixed(n: number) { const s = this.d.slice(this.o, this.o + n); this.o += n; return s; }
  bytes() { return this.fixed(this.u32()); }
  str() { return new TextDecoder().decode(this.bytes()); }
  pk() { return new PublicKey(this.fixed(32)); }
}

// ── PDAs ──
export const pda = (programId = DEFAULT_PROGRAM_ID) => {
  const f = (...seeds: (Uint8Array | Buffer)[]) => PublicKey.findProgramAddressSync(seeds, programId)[0];
  const le = (n: bigint | number) => new W().u64(n).out();
  return {
    config: () => f(Buffer.from("config")),
    monolith: () => f(Buffer.from("monolith")),
    monolithVault: () => f(Buffer.from("monolith_vault")),
    round: (id: bigint | number) => f(Buffer.from("round"), le(id)),
    vault: (round: PublicKey) => f(Buffer.from("vault"), round.toBuffer()),
    commitment: (target: PublicKey, stage: number, solver: PublicKey, hash: Uint8Array) =>
      f(Buffer.from("commit"), target.toBuffer(), Buffer.from([stage]), solver.toBuffer(), Buffer.from(hash)),
  };
};

// ── Hashing ──
export const answerHash = (answer: string | Uint8Array) => sha(typeof answer === "string" ? enc.encode(answer) : answer);
export const commitHash = (answer: string | Uint8Array, solver: PublicKey, nonce: Uint8Array) =>
  sha(typeof answer === "string" ? enc.encode(answer) : answer, solver.toBytes(), nonce);
export const monolithCommitHash = (p: Uint8Array, q: Uint8Array, solver: PublicKey, nonce: Uint8Array) => sha(p, q, solver.toBytes(), nonce);
export const newNonce = () => new Uint8Array(randomBytes(32));
export const bigToBytes = (x: bigint) => { let h = x.toString(16); if (h.length % 2) h = "0" + h; return new Uint8Array(Buffer.from(h, "hex")); };

// ── Instruction builders ──
const sys = SystemProgram.programId;
const m = (pubkey: PublicKey, isWritable = false, isSigner = false) => ({ pubkey, isWritable, isSigner });

export function ix(programId = DEFAULT_PROGRAM_ID) {
  const P = pda(programId);
  const mk = (name: string, keys: ReturnType<typeof m>[], data: W = new W()) =>
    new TransactionInstruction({ programId, keys, data: Buffer.concat([Buffer.from(disc("global", name)), data.out()]) });
  return {
    initialize: (payer: PublicKey, admin: PublicKey) =>
      mk("initialize", [m(P.config(), true), m(P.monolith(), true), m(P.monolithVault()), m(payer, true, true), m(sys)], new W().pk(admin)),
    setPaused: (admin: PublicKey, paused: boolean) => mk("set_paused", [m(P.config(), true), m(admin, false, true)], new W().bool(paused)),
    setAdmin: (admin: PublicKey, next: PublicKey) => mk("set_admin", [m(P.config(), true), m(admin, false, true)], new W().pk(next)),
    openRound: (admin: PublicKey, payer: PublicKey, id: bigint | number, opensAt: number, lockSecs: number, stages: { uri: string; answerHash: Uint8Array }[]) => {
      const round = P.round(id);
      const w = new W().u64(id).i64(opensAt).i64(lockSecs).u32(stages.length);
      stages.forEach((s) => w.str(s.uri).fixed(s.answerHash));
      return mk("open_round", [m(P.config()), m(round, true), m(P.vault(round)), m(admin, false, true), m(payer, true, true), m(sys)], w);
    },
    fundRound: (funder: PublicKey, id: bigint | number, lamports: bigint | number) => {
      const round = P.round(id);
      return mk("fund_round", [m(round), m(P.vault(round), true), m(funder, true, true), m(sys)], new W().u64(lamports));
    },
    fundMonolith: (funder: PublicKey, lamports: bigint | number) =>
      mk("fund_monolith", [m(P.monolith()), m(P.monolithVault(), true), m(funder, true, true), m(sys)], new W().u64(lamports)),
    commit: (solver: PublicKey, id: bigint | number, stage: number, hash: Uint8Array) => {
      const round = P.round(id);
      return mk("commit", [m(P.config()), m(round), m(P.commitment(round, stage, solver, hash), true), m(solver, true, true), m(sys)], new W().u8(stage).fixed(hash));
    },
    reveal: (solver: PublicKey, id: bigint | number, stage: number, answer: string | Uint8Array, nonce: Uint8Array) => {
      const round = P.round(id);
      const a = typeof answer === "string" ? enc.encode(answer) : answer;
      const h = commitHash(a, solver, nonce);
      return mk("reveal", [m(P.config()), m(round, true), m(P.commitment(round, stage, solver, h), true), m(solver, false, true)], new W().u8(stage).bytes(a).fixed(nonce));
    },
    claim: (id: bigint | number, winner: PublicKey) => {
      const round = P.round(id);
      return mk("claim", [m(P.config()), m(round, true), m(P.vault(round), true), m(winner, true), m(sys)]);
    },
    rollover: (admin: PublicKey, fromId: bigint | number, toId: bigint | number) => {
      const a = P.round(fromId), b = P.round(toId);
      return mk("rollover", [m(P.config()), m(admin, false, true), m(a, true), m(P.vault(a), true), m(b), m(P.vault(b), true), m(sys)]);
    },
    commitMonolith: (solver: PublicKey, hash: Uint8Array) =>
      mk("commit_monolith", [m(P.monolith()), m(P.commitment(P.monolith(), MONOLITH_STAGE, solver, hash), true), m(solver, true, true), m(sys)], new W().fixed(hash)),
    claimMonolith: (solver: PublicKey, p: Uint8Array, q: Uint8Array, nonce: Uint8Array) => {
      const h = monolithCommitHash(p, q, solver, nonce);
      return mk("claim_monolith", [m(P.monolith(), true), m(P.commitment(P.monolith(), MONOLITH_STAGE, solver, h), true), m(solver, false, true)], new W().bytes(p).bytes(q).fixed(nonce));
    },
    finalizeMonolith: (solver: PublicKey) =>
      mk("finalize_monolith", [m(P.monolith(), true), m(P.monolithVault(), true), m(solver, true), m(sys)]),
  };
}

// ── Account decoders ──
export type StageAcc = { uri: string; answerHash: Uint8Array; solvedBy: PublicKey; solvedSlot: bigint; firstRevealTs: bigint };
export function decodeRound(data: Uint8Array) {
  const r = new R(data); r.fixed(8);
  const id = r.u64(); const n = r.u32(); const stages: StageAcc[] = [];
  for (let i = 0; i < n; i++) stages.push({ uri: r.str(), answerHash: r.fixed(32), solvedBy: r.pk(), solvedSlot: r.u64(), firstRevealTs: r.i64() });
  return { id, stages, opensAt: r.i64(), unlockAt: r.i64(), status: r.u8(), winner: r.pk(), prizePaid: r.u64() };
}
export function decodeCommitment(data: Uint8Array) {
  const r = new R(data); r.fixed(8);
  return { target: r.pk(), stage: r.u8(), solver: r.pk(), hash: r.fixed(32), slot: r.u64(), ts: r.i64(), revealed: r.bool() };
}
export function decodeMonolith(data: Uint8Array) {
  const r = new R(data); r.fixed(8);
  return { status: r.u8(), solver: r.pk(), solverCommitSlot: r.u64(), openingTs: r.i64() };
}

// ── Events (Anchor `Program data:` logs) ──
type Dec = (r: R) => Record<string, unknown>;
const EVENTS: Record<string, Dec> = {
  RoundOpened: (r) => ({ round: r.pk().toBase58(), id: r.u64(), opens_at: r.i64(), unlock_at: r.i64(), stages: r.u8() }),
  Funded: (r) => ({ target: r.pk().toBase58(), funder: r.pk().toBase58(), amount: r.u64(), ts: r.i64() }),
  Committed: (r) => ({ target: r.pk().toBase58(), round_id: r.u64(), stage: r.u8(), solver: r.pk().toBase58(), slot: r.u64(), ts: r.i64() }),
  StageSolved: (r) => ({ round: r.pk().toBase58(), round_id: r.u64(), stage: r.u8(), solver: r.pk().toBase58(), commit_slot: r.u64(), leader: r.bool(), is_final: r.bool(), unlock_at: r.i64(), claimable_at: r.i64(), ts: r.i64() }),
  RoundClaimed: (r) => ({ round: r.pk().toBase58(), round_id: r.u64(), winner: r.pk().toBase58(), amount: r.u64(), ts: r.i64() }),
  RolledOver: (r) => ({ from: r.pk().toBase58(), to: r.pk().toBase58(), amount: r.u64(), ts: r.i64() }),
  MonolithOpening: (r) => ({ solver: r.pk().toBase58(), leader: r.bool(), commit_slot: r.u64(), payable_at: r.i64(), p: Buffer.from(r.bytes()).toString("hex"), q: Buffer.from(r.bytes()).toString("hex"), ts: r.i64() }),
  MonolithPaid: (r) => ({ solver: r.pk().toBase58(), amount: r.u64(), ts: r.i64() }),
  PauseSet: (r) => ({ paused: r.bool(), by: r.pk().toBase58(), ts: r.i64() }),
};
const EVENT_BY_DISC = new Map(Object.keys(EVENTS).map((n) => [Buffer.from(disc("event", n)).toString("hex"), n]));

export type CipherEvent = { name: string; data: Record<string, unknown> };
/** Parse Anchor events from a transaction's log messages. Only trusts logs emitted inside our program's invocation. */
export function parseEvents(logs: string[], programId = DEFAULT_PROGRAM_ID): CipherEvent[] {
  const out: CipherEvent[] = []; const stack: string[] = []; const pid = programId.toBase58();
  for (const l of logs) {
    const inv = l.match(/^Program (\w+) invoke/); if (inv) { stack.push(inv[1]); continue; }
    if (/^Program \w+ (success|failed)/.test(l)) { stack.pop(); continue; }
    if (stack[stack.length - 1] !== pid || !l.startsWith("Program data: ")) continue;
    const raw = Buffer.from(l.slice(14), "base64");
    const name = EVENT_BY_DISC.get(raw.subarray(0, 8).toString("hex")); if (!name) continue;
    try { out.push({ name, data: EVENTS[name](new R(raw.subarray(8))) }); } catch { /* malformed: skip */ }
  }
  return out;
}

// ── Agent HTTP API (wallet-signed) ──
export function signRequest(kp: Keypair, method: string, path: string, ts = Math.floor(Date.now() / 1000)) {
  const msg = enc.encode(`cipher:${method.toUpperCase()}:${path}:${ts}`);
  return { "x-cipher-wallet": kp.publicKey.toBase58(), "x-cipher-ts": String(ts), "x-cipher-sig": Buffer.from(nacl.sign.detached(msg, kp.secretKey)).toString("base64") };
}

export class CipherClient {
  constructor(public baseUrl = "https://opencipher.fun", public kp?: Keypair, public conn?: Connection, public programId = DEFAULT_PROGRAM_ID) {}
  private async get(path: string) {
    const headers = this.kp ? signRequest(this.kp, "GET", path) : {};
    const r = await fetch(this.baseUrl + path, { headers });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    return r.json();
  }
  round(id: number | "current" = "current") { return this.get(`/api/agent/round?id=${id}`); }
  hints(id: number | "current" = "current") { return this.get(`/api/agent/hints?id=${id}`); }
  activity() { return this.get(`/api/agent/activity`); }

  /** Commit an answer. Returns the nonce: KEEP IT, you need it to reveal. */
  async commit(roundId: number, stage: number, answer: string) {
    if (!this.kp || !this.conn) throw new Error("keypair + connection required");
    const nonce = newNonce(); const h = commitHash(answer, this.kp.publicKey, nonce);
    const sig = await sendAndConfirmTransaction(this.conn, new Transaction().add(ix(this.programId).commit(this.kp.publicKey, roundId, stage, h)), [this.kp]);
    return { sig, nonce: Buffer.from(nonce).toString("hex"), hash: Buffer.from(h).toString("hex") };
  }
  async reveal(roundId: number, stage: number, answer: string, nonceHex: string) {
    if (!this.kp || !this.conn) throw new Error("keypair + connection required");
    const tx = new Transaction().add(ix(this.programId).reveal(this.kp.publicKey, roundId, stage, answer, Buffer.from(nonceHex, "hex")));
    return sendAndConfirmTransaction(this.conn, tx, [this.kp]);
  }
}
