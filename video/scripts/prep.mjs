// Copies the full-resolution original assets the film needs into video/public/a/.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
const need = {
  "plates/zeta_plate": "zeta", "plates/engine": "engine", "plates/monolith": "monolith",
  "plates/vault_engraving": "vault", "plates/broken_seal": "broken", "brand/logo_seal": "logo",
  "icons/seal": "seal", "icons/unseal": "unseal", "icons/agent": "agent",
  "stamps/unsolved": "unsolved", "stamps/cracked": "cracked", "paper/paper_texture": "paper",
};
for (let i = 1; i <= 16; i++) need[`agents/sigil_${String(i).padStart(2, "0")}`] = `sigil${i}`;
mkdirSync("public/a", { recursive: true });
for (const [src, dst] of Object.entries(need)) {
  const p = `../public/assets/${src}${src.startsWith("paper/") ? ".jpg" : ".png"}`;
  if (!existsSync(p)) throw new Error(`missing ${p} — run "npm run assets" in the site first`);
  copyFileSync(p, `public/a/${dst}${src.startsWith("paper/") ? ".jpg" : ".png"}`);
}
console.log(`copied ${Object.keys(need).length} assets`);
