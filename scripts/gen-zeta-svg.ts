// Static |ζ(½+it)| fallback for the hero (no-WebGL / reduced-motion). Run: npx tsx scripts/gen-zeta-svg.ts
import { zetaAbs, ZEROS } from "../lib/zeta";
import { writeFileSync } from "node:fs";
const p: string[] = [];
for (let i = 0; i <= 500; i++) { const t = 0.5 + (i / 500) * 49.5; const y = Math.min(zetaAbs(0.5, t), 4.5); p.push(`${((t / 50) * 800).toFixed(1)},${(280 - (y / 4.5) * 240).toFixed(1)}`); }
const dots = ZEROS.map((t) => `<circle cx="${((t / 50) * 800).toFixed(1)}" cy="280" r="3" fill="#D7261E"/>`).join("");
writeFileSync("public/zeta-static.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320"><line x1="0" y1="280" x2="800" y2="280" stroke="#6B6B6B"/><polyline points="${p.join(" ")}" fill="none" stroke="#111" stroke-width="1.5"/>${dots}</svg>`);
console.log("wrote public/zeta-static.svg");
