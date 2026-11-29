// One-time: create Config + Monolith accounts. Usage: NEXT_PUBLIC_PROGRAM_ID=... tsx scripts/init-program.ts <payer.json> <rpc> [admin]
import { readFileSync } from "node:fs";
import { Connection, Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { ix, pda, DEFAULT_PROGRAM_ID } from "../sdk/ts";

const [kpPath, rpc, adminArg] = process.argv.slice(2);
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(kpPath, "utf8"))));
const admin = adminArg ? new PublicKey(adminArg) : payer.publicKey;
const conn = new Connection(rpc, "confirmed");
const P = pda(DEFAULT_PROGRAM_ID);
if (await conn.getAccountInfo(P.config())) { console.log("already initialized"); process.exit(0); }
const sig = await sendAndConfirmTransaction(conn, new Transaction().add(ix(DEFAULT_PROGRAM_ID).initialize(payer.publicKey, admin)), [payer]);
console.log(`initialized ✓ ${sig}\nprogram ${DEFAULT_PROGRAM_ID.toBase58()}\nmonolith vault ${P.monolithVault().toBase58()}\nadmin ${admin.toBase58()}`);
