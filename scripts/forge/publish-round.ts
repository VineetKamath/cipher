/**
 * Publish a forged round (run by the TEAM, who only ever receive public/ + manifest.json):
 *   npx tsx scripts/forge/publish-round.ts --manifest forge-out/round-7/manifest.json --opens-at 2026-12-01T16:00:00Z [--title "..."] [--demo]
 *   (devnet only) add --admin-keypair ./keys/devnet-admin.json to send open_round directly.
 * 1) copies stage files to public/rounds/<id>/   2) upserts rounds/stages/hints   3) prints/sends open_round.
 */
import { readFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { Connection, Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { ix, pda, DEFAULT_PROGRAM_ID } from "../../sdk/ts";

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const mPath = arg("--manifest"); const opensAtIso = arg("--opens-at");
if (!mPath || !opensAtIso) throw new Error("--manifest and --opens-at required");
const m = JSON.parse(readFileSync(mPath, "utf8")) as { round: number; lock_secs: number; stages: { stage: number; uri: string; answer_hash: string; title: string }[]; hints: { stage: number; release_offset_secs: number; text: string }[] };
const opensAt = Math.floor(Date.parse(opensAtIso) / 1000);
if (m.lock_secs < 48 * 3600) throw new Error("lock < 48h");

// 1) stage files
const dest = join("public", "rounds", String(m.round)); mkdirSync(dest, { recursive: true });
m.stages.forEach((s) => copyFileSync(join(dirname(mPath), "public", `stage-${s.stage + 1}.json`), join(dest, `stage-${s.stage + 1}.json`)));
console.log(`copied ${m.stages.length} stage files → ${dest} (deploy the site so the URIs resolve)`);

// 2) database
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const P = pda(DEFAULT_PROGRAM_ID); const roundPk = P.round(m.round).toBase58();
if (url && key) {
  const db = createClient(url, key);
  const demo = process.argv.includes("--demo");
  await db.from("rounds").upsert({ id: m.round, pubkey: roundPk, title: arg("--title") ?? m.stages[0].title, status: "scheduled", opens_at: new Date(opensAt * 1000).toISOString(), unlock_at: new Date((opensAt + m.lock_secs) * 1000).toISOString(), is_demo: demo });
  await db.from("stages").upsert(m.stages.map((s) => ({ round_id: m.round, idx: s.stage, title: s.title, uri: s.uri, answer_hash: s.answer_hash })));
  await db.from("hints").delete().eq("round_id", m.round);
  await db.from("hints").insert(m.hints.map((h) => ({ round_id: m.round, stage: h.stage, text: h.text, release_at: new Date((opensAt + h.release_offset_secs) * 1000).toISOString(), created_by: "forge" })));
  console.log("database rows written");
} else console.log("(no Supabase env — skipped DB)");

// 3) open_round
const admin = new PublicKey(process.env.ADMIN_MULTISIG || PublicKey.default);
const stages = m.stages.map((s) => ({ uri: s.uri, answerHash: Uint8Array.from(Buffer.from(s.answer_hash, "hex")) }));
const kpPath = arg("--admin-keypair");
if (kpPath) {
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(kpPath, "utf8"))));
  const conn = new Connection(process.env.REFILL_RPC_URL || "https://api.devnet.solana.com", "confirmed");
  const sig = await sendAndConfirmTransaction(conn, new Transaction().add(ix().openRound(kp.publicKey, kp.publicKey, m.round, opensAt, m.lock_secs, stages)), [kp]);
  console.log("open_round sent:", sig);
} else {
  const i = ix().openRound(admin, admin, m.round, opensAt, m.lock_secs, stages);
  console.log("\nopen_round instruction for the multisig:\n", JSON.stringify({ programId: i.programId.toBase58(), keys: i.keys.map((k) => ({ ...k, pubkey: k.pubkey.toBase58() })), data_base58: bs58.encode(i.data) }, null, 2));
}
