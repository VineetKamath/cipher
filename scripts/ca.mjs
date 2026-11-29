// Set the token CA everywhere in one go:  npm run ca -- <MINT_ADDRESS>
// 1) validates it  2) writes NEXT_PUBLIC_CIPHER_MINT to .env.local  3) updates Render + redeploys (needs RENDER_API_KEY)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import bs58 from "bs58";

const mint = (process.argv[2] || "").trim();
let ok = false;
try { ok = bs58.decode(mint).length === 32; } catch {}
if (!ok) { console.error("Usage: npm run ca -- <MINT_ADDRESS>   (must be a valid Solana address)"); process.exit(1); }

const ENV = ".env.local";
let txt = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
txt = /^NEXT_PUBLIC_CIPHER_MINT=.*$/m.test(txt) ? txt.replace(/^NEXT_PUBLIC_CIPHER_MINT=.*$/m, `NEXT_PUBLIC_CIPHER_MINT=${mint}`) : txt + `\nNEXT_PUBLIC_CIPHER_MINT=${mint}\n`;
writeFileSync(ENV, txt);
console.log(`✓ .env.local  NEXT_PUBLIC_CIPHER_MINT=${mint}`);

const env = Object.fromEntries(txt.split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/\s+#.*$/, "").trim()]));
const key = env.RENDER_API_KEY, svc = env.RENDER_SERVICE_ID;
if (!key || !svc) { console.log("! RENDER_API_KEY / RENDER_SERVICE_ID not set in .env.local, so the live site was NOT updated."); process.exit(0); }

const api = (path, method, body) => fetch(`https://api.render.com/v1/services/${svc}${path}`, { method, headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json" }, body: body && JSON.stringify(body) });
const r1 = await api(`/env-vars/NEXT_PUBLIC_CIPHER_MINT`, "PUT", { value: mint });
if (!r1.ok) { console.error(`✗ Render env update failed: ${r1.status} ${await r1.text()}`); process.exit(1); }
console.log("✓ Render env updated");
const r2 = await api(`/deploys`, "POST", { clearCache: "do_not_clear" });
if (!r2.ok) { console.error(`✗ Render deploy trigger failed: ${r2.status} ${await r2.text()}`); process.exit(1); }
console.log("✓ Redeploy started. Live in ~3 minutes at https://opencipher.fun");
