// Show / hide the token CA on the live site INSTANTLY (no rebuild):
//   npm run ca -- <MINT_ADDRESS>     show it (live within ~15s)
//   npm run ca -- hide               hide it again
// Writes to the site's Upstash store (UPSTASH_REDIS_REST_URL/TOKEN from .env.local).
import { readFileSync, existsSync } from "node:fs";
import bs58 from "bs58";

const arg = (process.argv[2] || "").trim();
const env = existsSync(".env.local")
  ? Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/\s+#.*$/, "").trim()]))
  : {};
const url = env.UPSTASH_REDIS_REST_URL, token = env.UPSTASH_REDIS_REST_TOKEN;
if (!url || !token) { console.error("✗ UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN missing in .env.local"); process.exit(1); }
const redis = (cmd) => fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) }).then((r) => r.json());

if (arg === "hide" || arg === "clear") {
  await redis(["DEL", "cipher:ca"]);
  console.log("✓ CA hidden. The site shows 'CA: coming soon' within ~15s.");
  process.exit(0);
}
let ok = false;
try { ok = bs58.decode(arg).length === 32; } catch {}
if (!ok) { console.error("Usage: npm run ca -- <MINT_ADDRESS>   |   npm run ca -- hide"); process.exit(1); }
const res = await redis(["SET", "cipher:ca", arg]);
if (res.result !== "OK") { console.error("✗ Upstash write failed:", JSON.stringify(res)); process.exit(1); }
console.log(`✓ CA is live: ${arg}\n  Shows on opencipher.fun within ~15s. Undo with: npm run ca -- hide`);
