// Pre-generates every responsive size of /public/assets/**/*.{png,jpg} to WebP (sharp) at build time,
// and writes lib/assets-manifest.json. Runtime never resizes images.
import { readdirSync, statSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, relative, extname } from "node:path";

const ROOT = new URL("../public/assets/", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
const OUT = join(ROOT, "_gen");
const MANIFEST = new URL("../lib/assets-manifest.json", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
const WIDTHS = { plates: [480, 960, 1600], banner: [1500], brand: [128, 256, 512], icons: [96, 192, 384], stamps: [240, 480], agents: [64, 128, 256], paper: [512, 1024] };

function walk(d) { return existsSync(d) ? readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? (f === "_gen" ? [] : walk(p)) : [p]; }) : []; }

let sharp = null;
try { sharp = (await import("sharp")).default; } catch { console.warn("[assets] sharp unavailable — writing empty manifest"); }

const manifest = {};
if (sharp) {
  for (const file of walk(ROOT).filter((f) => /\.(png|jpe?g)$/i.test(f))) {
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    const key = rel.slice(0, -extname(rel).length);
    const group = key.split("/")[0];
    const meta = await sharp(file).metadata();
    const widths = (WIDTHS[group] || [480, 960]).filter((w) => w <= (meta.width || 0));
    if (!widths.length) widths.push(meta.width);
    mkdirSync(join(OUT, key.split("/").slice(0, -1).join("/")), { recursive: true });
    for (const w of widths) {
      const dest = join(OUT, `${key}-${w}.webp`);
      if (!existsSync(dest) || statSync(dest).mtimeMs < statSync(file).mtimeMs)
        await sharp(file).resize({ width: w }).webp({ quality: 82, alphaQuality: 90, effort: 5 }).toFile(dest);
    }
    manifest[key] = { widths, w: meta.width, h: meta.height };
  }
}
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
console.log(`[assets] ${Object.keys(manifest).length} assets → WebP`);
