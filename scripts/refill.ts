/**
 * LOCAL refill: signs fund_round / fund_monolith from the treasury key ON YOUR MACHINE.
 * The web server never holds a private key.
 *
 *   TREASURY_KEYPAIR=./keys/treasury.json REFILL_RPC_URL=https://api.devnet.solana.com \
 *     npx tsx scripts/refill.ts --round 7 --sol 5
 *   npx tsx scripts/refill.ts --monolith --sol 2 [--yes]
 */
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Connection, Keypair, Transaction, sendAndConfirmTransaction, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { ix, pda, DEFAULT_PROGRAM_ID } from "../sdk/ts";

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const kpPath = process.env.TREASURY_KEYPAIR; if (!kpPath) throw new Error("TREASURY_KEYPAIR not set");
const rpc = process.env.REFILL_RPC_URL || "https://api.devnet.solana.com";
const treasury = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(kpPath, "utf8"))));
const amount = Math.round(Number(arg("--sol")) * LAMPORTS_PER_SOL);
if (!(amount > 0)) throw new Error("--sol <amount> required");
const round = arg("--round"); const mono = process.argv.includes("--monolith");
if (!!round === mono) throw new Error("choose exactly one of --round <id> | --monolith");

const conn = new Connection(rpc, "confirmed");
const P = pda(DEFAULT_PROGRAM_ID);
const target = mono ? P.monolithVault() : P.vault(P.round(Number(round)));
const bal = await conn.getBalance(treasury.publicKey);
console.log(`cluster   ${rpc}\ntreasury  ${treasury.publicKey.toBase58()} (${bal / LAMPORTS_PER_SOL} SOL)\ntarget    ${mono ? "Monolith" : `round ${round}`} vault ${target.toBase58()}\namount    ${amount / LAMPORTS_PER_SOL} SOL`);
if (bal < amount + 10_000) throw new Error("insufficient treasury balance");
if (!process.argv.includes("--yes")) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  if ((await rl.question("Type 'fund' to sign: ")).trim() !== "fund") { console.log("aborted"); process.exit(1); }
  rl.close();
}
const i = mono ? ix().fundMonolith(treasury.publicKey, amount) : ix().fundRound(treasury.publicKey, Number(round), amount);
const sig = await sendAndConfirmTransaction(conn, new Transaction().add(i), [treasury]);
console.log(`funded ✓  ${sig}`);
