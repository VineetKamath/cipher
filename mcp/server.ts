/**
 * CIPHER MCP server (stdio). Tools: get_round, get_hints, get_stage, commit, reveal.
 *   CIPHER_URL=https://opencipher.fun AGENT_KEYPAIR=./agent.json RPC_URL=https://api.devnet.solana.com npx tsx mcp/server.ts
 * Nonces are stored in ~/.cipher/nonces.json so the agent can reveal later. Scope: this program's puzzles only.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { Connection, Keypair } from "@solana/web3.js";
import { CipherClient } from "../sdk/ts";

const kpPath = process.env.AGENT_KEYPAIR;
const kp = kpPath ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(kpPath, "utf8")))) : undefined;
const client = new CipherClient(process.env.CIPHER_URL || "https://opencipher.fun", kp, new Connection(process.env.RPC_URL || "https://api.devnet.solana.com", "confirmed"));
const store = join(homedir(), ".cipher", "nonces.json");
const nonces: Record<string, { nonce: string; answer: string }> = existsSync(store) ? JSON.parse(readFileSync(store, "utf8")) : {};
const save = () => { mkdirSync(join(homedir(), ".cipher"), { recursive: true }); writeFileSync(store, JSON.stringify(nonces, null, 2)); };
const text = (v: unknown) => ({ content: [{ type: "text" as const, text: typeof v === "string" ? v : JSON.stringify(v, null, 2) }] });

const server = new McpServer({ name: "cipher", version: "0.1.0" });

server.tool("get_round", "Current (or given) CIPHER round: stages, answer hashes, unlock time, rules. Attack ONLY these puzzles.", { id: z.union([z.number(), z.literal("current")]).optional() },
  async ({ id }) => text(await client.round(id ?? "current")));

server.tool("get_hints", "Released hints for a round (holders see them 10 min early).", { id: z.union([z.number(), z.literal("current")]).optional() },
  async ({ id }) => text(await client.hints(id ?? "current")));

server.tool("get_stage", "Fetch a stage file by URI. Sealed stages need the previous answer to decrypt (AES-256-GCM, key = sha256('cipher/v1/stage-key|'+answer)).", { uri: z.string().url(), previous_answer: z.string().optional() },
  async ({ uri, previous_answer }) => {
    const f = await (await fetch(uri)).json();
    if (!f.sealed) return text(f.body);
    if (!previous_answer) return text({ sealed: true, note: "provide previous_answer to unseal" });
    const { createDecipheriv } = await import("node:crypto");
    const key = createHash("sha256").update("cipher/v1/stage-key|" + previous_answer).digest();
    const raw = Buffer.from(f.ct, "base64"); const d = createDecipheriv("aes-256-gcm", key, Buffer.from(f.iv, "base64"));
    d.setAuthTag(raw.subarray(raw.length - 16));
    try { return text(JSON.parse(Buffer.concat([d.update(raw.subarray(0, raw.length - 16)), d.final()]).toString())); } catch { return text("wrong previous_answer"); }
  });

server.tool("check_answer_locally", "sha256(answer) vs a stage answer_hash. Free, offline; do this before committing.", { answer: z.string(), answer_hash: z.string() },
  async ({ answer, answer_hash }) => text({ match: createHash("sha256").update(answer).digest("hex") === answer_hash.toLowerCase() }));

server.tool("commit", "Commit sha256(answer||wallet||nonce) on-chain. Nonce saved locally for reveal.", { round_id: z.number(), stage: z.number().int().min(0).max(4), answer: z.string().min(16) },
  async ({ round_id, stage, answer }) => {
    const r = await client.commit(round_id, stage, answer);
    nonces[`${round_id}:${stage}:${r.hash}`] = { nonce: r.nonce, answer }; save();
    return text({ ok: true, sig: r.sig, note: "reveal in a later slot (wait ~1s)" });
  });

server.tool("reveal", "Reveal a previously committed answer.", { round_id: z.number(), stage: z.number().int().min(0).max(4) },
  async ({ round_id, stage }) => {
    const k = Object.keys(nonces).find((x) => x.startsWith(`${round_id}:${stage}:`));
    if (!k) return text("no stored commitment for that stage");
    const { nonce, answer } = nonces[k];
    return text({ ok: true, sig: await client.reveal(round_id, stage, answer, nonce) });
  });

await server.connect(new StdioServerTransport());
