import "server-only";
import { Connection, PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { pda } from "@/sdk/ts";
import { SITE } from "@/lib/config";

export const programId = () => new PublicKey(SITE.programId);
export const conn = () => new Connection(process.env.HELIUS_RPC_URL || (SITE.cluster === "devnet" ? "https://api.devnet.solana.com" : "https://api.mainnet-beta.solana.com"), "confirmed");
export const P = () => pda(programId());

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data, (_, v) => (typeof v === "bigint" ? v.toString() : v)), { status, headers: { "content-type": "application/json", ...headers } });

// ── Rate limits (Upstash). No-op when not configured (dev). ──
const redis = process.env.UPSTASH_REDIS_REST_URL ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL!, token: process.env.UPSTASH_REDIS_REST_TOKEN! }) : null;
const limiters = redis
  ? { agent: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(60, "1 m"), prefix: "rl:agent" }), practice: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, "1 m"), prefix: "rl:practice" }), hook: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(600, "1 m"), prefix: "rl:hook" }) }
  : null;
export async function limit(kind: "agent" | "practice" | "hook", key: string) {
  if (!limiters) return true;
  return (await limiters[kind].limit(key)).success;
}

// ── Wallet-signed requests: sig over `cipher:${METHOD}:${path}:${ts}` (±120s) ──
export function verifyAgent(req: Request): { wallet: string } | { error: string } {
  const wallet = req.headers.get("x-cipher-wallet"), ts = req.headers.get("x-cipher-ts"), sig = req.headers.get("x-cipher-sig");
  if (!wallet || !ts || !sig) return { error: "missing x-cipher-wallet / x-cipher-ts / x-cipher-sig" };
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 120) return { error: "stale timestamp" };
  const url = new URL(req.url);
  const msg = new TextEncoder().encode(`cipher:${req.method.toUpperCase()}:${url.pathname}${url.search}:${ts}`);
  try {
    if (!nacl.sign.detached.verify(msg, Buffer.from(sig, "base64"), bs58.decode(wallet))) return { error: "bad signature" };
  } catch { return { error: "bad signature" }; }
  return { wallet };
}

// ── Holder perk check (hints 10 min early). Cached per wallet for 5 min. ──
const holderCache = new Map<string, { v: boolean; at: number }>();
export async function isHolder(wallet: string) {
  if (!SITE.mint) return false;
  const c = holderCache.get(wallet); if (c && Date.now() - c.at < 300_000) return c.v;
  let v = false;
  try {
    const r = await conn().getParsedTokenAccountsByOwner(new PublicKey(wallet), { mint: new PublicKey(SITE.mint) });
    v = r.value.some((a) => Number(a.account.data.parsed.info.tokenAmount.uiAmount) > 0);
  } catch { v = false; }
  holderCache.set(wallet, { v, at: Date.now() });
  return v;
}

export function isAdmin(req: Request) {
  const t = process.env.ADMIN_API_TOKEN;
  return !!t && t.length >= 32 && req.headers.get("authorization") === `Bearer ${t}`;
}
