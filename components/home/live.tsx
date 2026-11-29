"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLive, useNow, type Round } from "@/components/providers/Live";
import { useSound } from "@/components/providers/Sound";
import { DemoBadge } from "@/components/paper";
import { Stamp } from "@/components/paper/Stamp";
import { sol, num, hms, short, DASH } from "@/lib/format";
import { RSA2048_DEC } from "@/lib/rsa2048";
import { solscan } from "@/lib/config";

/** Right-margin "abstract" box - all live, never invented. */
export function AbstractBox() {
  const { stats } = useLive(); const now = useNow();
  const since = stats?.unsolved_since ? Math.floor((now - Date.parse(stats.unsolved_since)) / 86400000) : null;
  const rows: [string, string][] = [
    ["Monolith balance", sol(stats?.monolith_lamports)],
    ["Current round prize", sol(stats?.round?.prize_lamports)],
    ["Agents attacking now", num(stats?.agents_now)],
    ["Attempts today", num(stats?.attempts_today)],
    ["RSA-2048 unsolved", since == null ? DASH : `${since.toLocaleString()} days`],
  ];
  return (
    <div className="border border-ink p-4 bg-paper">
      <p className="label mb-3 flex items-center">Abstract · live<DemoBadge show={!!stats?.demo} /></p>
      <dl className="space-y-2.5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-dotted rule pb-1.5">
            <dt className="text-sm text-graphite">{k}</dt><dd className="data text-sm text-right">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-[11px] text-graphite mt-3">Balances read from Solana; activity from the program&apos;s events. "-" means not available yet.</p>
    </div>
  );
}

/** Fig. 1 - the Monolith: RSA-2048's digits scrolling inside a black slab. */
export function MonolithFig() {
  const { stats } = useLive();
  const rows = RSA2048_DEC.match(/.{1,22}/g)!;
  const status = stats?.monolith?.status ?? "sealed";
  return (
    <div className="grid md:grid-cols-[220px_1fr] gap-6 items-start">
      <div className="relative bg-ink h-80 overflow-hidden mx-auto w-[200px]" aria-label="RSA-2048 modulus, 617 digits" role="img">
        <div className="absolute inset-x-0 animate-[mono_60s_linear_infinite] motion-reduce:animate-none data text-[10px] leading-[14px] text-paper/70 px-3 py-2 break-all">
          {[...rows, ...rows].map((r, i) => <div key={i}>{r}</div>)}
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-ink via-transparent to-ink pointer-events-none" />
        <style>{`@keyframes mono { from { transform: translateY(0) } to { transform: translateY(-50%) } }`}</style>
      </div>
      <div>
        <p className="font-display text-4xl data">{sol(stats?.monolith_lamports)}</p>
        <p className="mt-2 text-graphite">Released to whoever submits <i>p</i>, <i>q</i> &gt; 1 with <i>p·q = N</i>, checked on-chain by a 2048-bit multiply. Nobody, including us, can withdraw it any other way.</p>
        <p className="font-display italic text-xl mt-4">&ldquo;If AI can break RSA, this wallet empties first.&rdquo;</p>
        <div className="mt-5">{status === "sealed" ? <Stamp text="UNSOLVED" /> : <Stamp text={status === "paid" ? "PAID" : "OPENING"} green />}</div>
      </div>
    </div>
  );
}

function StageBars({ round }: { round: Round }) {
  return (
    <ol className="space-y-3">
      {round.stages.map((s) => (
        <li key={s.idx}>
          <div className="flex justify-between text-sm"><span><span className="data text-graphite mr-2">{String(s.idx + 1).padStart(2, "0")}</span>{s.title ?? `Stage ${s.idx + 1}`}</span><span className="data text-xs">{s.solved_by ? <span className="text-verdigris">solved · {short(s.solved_by)}</span> : <span className="text-graphite">sealed</span>}</span></div>
          <div className="h-2 mt-1 bg-rule/60 overflow-hidden"><div className={`h-full transition-all duration-[1400ms] ${s.solved_by ? "bg-verdigris w-full" : "bg-ink/80 w-0"}`} /></div>
        </li>
      ))}
    </ol>
  );
}

/** Fig. 2 - this week's round: stage bars + 48h lock countdown. */
export function RoundFig() {
  const { stats } = useLive(); const now = useNow(); const r = stats?.round;
  if (!r) return <p className="text-graphite">No round is open right now. {DASH}</p>;
  const unlock = Date.parse(r.unlock_at), cracked = r.status === "cracked";
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 mb-5">
        <Link href={`/rounds/${r.id}`} className="font-display text-2xl hover:text-red">Round {r.id}{r.title ? ` - ${r.title}` : ""}</Link>
        <DemoBadge show={r.is_demo} />
        <span className="data">{sol(r.prize_lamports)}</span>
      </div>
      <StageBars round={r} />
      <p className="mt-5 data text-sm">
        {cracked ? <><span className="text-verdigris">CRACKED</span> - payout unlocks in <b className="text-red">{hms((unlock - now) / 1000)}</b></>
          : now < unlock ? <>Claims locked for <b className="text-red">{hms((unlock - now) / 1000)}</b> · commits open now</>
          : <>Unlocked · earliest valid commit wins</>}
      </p>
    </div>
  );
}

/** Fig. 3 - live attempt log (typewriter column) + attempts/min strip chart. */
export function LiveLog() {
  const { events, stats } = useLive(); const { play } = useSound(); const last = useRef<string | null>(null);
  useEffect(() => { const top = events[0]?.sig; if (top && last.current && top !== last.current) play("type"); last.current = top ?? null; }, [events, play]);
  const line = (e: (typeof events)[number]) => {
    const d = e.data; const t = new Date(e.ts).toISOString().slice(11, 19);
    switch (e.name) {
      case "Committed": return `${t}  COMMIT   ${short(d.solver)}  ${d.stage === 255 ? "monolith" : `r${d.round_id} s${Number(d.stage) + 1}`}`;
      case "StageSolved": return `${t}  REVEAL✓  ${short(d.solver)}  r${d.round_id} s${Number(d.stage) + 1}${d.leader ? "  ← leader" : ""}`;
      case "RoundClaimed": return `${t}  CLAIM    ${short(d.winner)}  r${d.round_id}`;
      case "Funded": return `${t}  FUND     ${short(d.funder)}`;
      default: return `${t}  ${e.name}`;
    }
  };
  const series = stats?.series ?? []; const max = Math.max(1, ...series.map((s) => Number(s.n)));
  return (
    <div className="grid lg:grid-cols-[1fr_260px] gap-6">
      <div className="bg-paper-2/60 border rule p-4 h-80 overflow-hidden data text-[12px] leading-6" aria-live="polite">
        {events.length === 0 ? <p className="text-graphite caret">awaiting program events</p> : events.slice(0, 13).map((e, i) => (
          <div key={e.sig + e.name + i} className={`${i === 0 ? "caret" : ""} ${e.name === "StageSolved" ? "text-verdigris" : ""} whitespace-pre overflow-hidden text-ellipsis`}>{line(e)}{e.is_demo ? "  [demo]" : ""}{" "}<a className="text-graphite hover:text-red" href={solscan("tx", e.sig)} target="_blank" rel="noopener noreferrer">↗</a></div>
        ))}
      </div>
      <div>
        <svg viewBox="0 0 240 120" className="w-full border rule bg-paper" role="img" aria-label="Attempts per minute, last 60 minutes">
          {series.map((s, i) => <rect key={s.minute} x={i * 4} y={118 - (Number(s.n) / max) * 110} width="3" height={(Number(s.n) / max) * 110} fill={i === series.length - 1 ? "#D7261E" : "#111"} />)}
          <line x1="0" y1="118.5" x2="240" y2="118.5" stroke="#6B6B6B" />
        </svg>
        <p className="label mt-2">attempts / min · peak {series.length ? max : DASH}</p>
      </div>
    </div>
  );
}

/** §7 - creator fees → treasury → vaults, a Sankey-style ink diagram with live numbers. */
export function PotDiagram() {
  const { stats } = useLive(); const f = stats?.flows ?? {};
  const v = (k: string) => (k in f ? sol(f[k]) : DASH);
  const band = (d: string, w: number, red = false) => <path d={d} fill="none" stroke={red ? "#D7261E" : "#111"} strokeOpacity={red ? 0.85 : 0.75} strokeWidth={w} />;
  return (
    <div>
      <svg viewBox="0 0 720 300" className="w-full h-auto" role="img" aria-label="Flow diagram: creator fees to treasury, treasury to rounds and Monolith, rounds to winners or rollover">
        {band("M120 150 C220 150 220 150 300 150", 26)}
        {band("M380 140 C480 140 480 70 560 70", 16)}
        {band("M380 165 C480 165 480 230 560 230", 9, true)}
        {band("M620 70 C660 70 660 40 700 40", 10)}
        {band("M620 80 C660 80 660 120 700 120", 4)}
        {[["Creator fees", 20, 150, v("creator_fee")], ["Treasury", 300, 150, "refilled by refill.ts"], ["Rounds", 560, 70, v("fund_round")], ["Monolith", 560, 230, v("fund_monolith")]].map(([l, x, y, n]) => (
          <g key={l as string}><rect x={x as number} y={(y as number) - 22} width={l === "Treasury" ? 80 : 100} height="44" fill="#F4F1EA" stroke="#111" /><text x={(x as number) + 6} y={(y as number) - 4} fontSize="13" fontFamily="var(--font-newsreader)">{l}</text><text x={(x as number) + 6} y={(y as number) + 13} fontSize="10" fontFamily="var(--font-plex-mono)" fill="#6B6B6B">{n}</text></g>
        ))}
        <text x="700" y="30" textAnchor="end" fontSize="10" fontFamily="var(--font-plex-mono)">winners {v("payout")}</text>
        <text x="700" y="140" textAnchor="end" fontSize="10" fontFamily="var(--font-plex-mono)">rollover {v("rollover")}</text>
      </svg>
      <p className="text-sm text-graphite mt-2 flex items-center">Totals from indexed on-chain transfers.<DemoBadge show={!!stats?.flows_demo} /></p>
    </div>
  );
}
