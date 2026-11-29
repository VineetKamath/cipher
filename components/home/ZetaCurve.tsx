import { zetaAbs, ZEROS } from "@/lib/zeta";
import { InkDraw } from "@/components/paper";

/** Engraved-style plot of |ζ(1/2 + it)|, 0 < t < 50, that inks itself on scroll. Computed at build. */
export function ZetaCurve() {
  const W = 720, H = 180, T = 50;
  const pts: string[] = [];
  for (let i = 0; i <= 600; i++) { const t = 0.5 + (i / 600) * (T - 0.5); const y = Math.min(zetaAbs(0.5, t), 4.5); pts.push(`${((t / T) * W).toFixed(1)},${(H - 12 - (y / 4.5) * (H - 30)).toFixed(1)}`); }
  return (
    <InkDraw>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Plot of the absolute value of zeta along the critical line, touching zero at each non-trivial zero">
        <line x1="0" y1={H - 12} x2={W} y2={H - 12} stroke="#6B6B6B" strokeWidth="1" />
        <polyline points={pts.join(" ")} fill="none" stroke="#111" strokeWidth="1.4" />
        {ZEROS.map((t) => <g key={t}><line x1={(t / T) * W} y1={H - 18} x2={(t / T) * W} y2={H - 6} stroke="#D7261E" strokeWidth="1.5" /></g>)}
        <text x="4" y="14" fontFamily="var(--font-plex-mono)" fontSize="11" fill="#6B6B6B">|ζ(½ + it)|</text>
        <text x={W - 4} y={H} textAnchor="end" fontFamily="var(--font-plex-mono)" fontSize="11" fill="#6B6B6B">t → 50</text>
      </svg>
    </InkDraw>
  );
}
