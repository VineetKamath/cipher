"use client";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { gsap, ScrollTrigger } from "@/lib/gsap";

const fade = { initial: { opacity: 0, y: 30 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-15%" } };

/* ───────────── The 30-second version ───────────── */
const Icon = {
  vault: (<svg viewBox="0 0 64 64" className="w-14 h-14" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="6" width="52" height="52" /><circle cx="32" cy="32" r="16" /><circle cx="32" cy="32" r="4" fill="currentColor" />{[0, 60, 120].map((a) => <line key={a} x1="32" y1="16" x2="32" y2="48" transform={`rotate(${a} 32 32)`} />)}</svg>),
  chain: (<svg viewBox="0 0 64 64" className="w-14 h-14" fill="none" stroke="currentColor" strokeWidth="2">{[6, 24, 42].map((x, i) => <g key={x}><rect x={x} y="30" width="16" height="18" fill={i === 0 ? "currentColor" : "none"} /><path d={`M${x + 3} 30 v-6 a5 5 0 0 1 10 0 v6`} /></g>)}<path d="M22 39 h2 M40 39 h2" /></svg>),
  agent: (<svg viewBox="0 0 64 64" className="w-14 h-14" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="12" width="48" height="36" /><path d="M16 24 l6 5 -6 5 M26 36 h12" /><path d="M24 56 h16 M32 48 v8" /></svg>),
};

export function Explainer() {
  const items = [
    { icon: Icon.vault, t: "A vault locked by RSA-2048", d: "The Monolith pays whoever factors a famous 617-digit number. That's the same maths that protects much of today's internet. Nobody has ever done it, and nobody can take the money any other way." },
    { icon: Icon.chain, t: "A weekly chain of hard puzzles", d: "Each round has 3–5 stages of serious cryptanalysis. Solve one and its answer unlocks the next stage's text. Hints drop every 12 hours. Expected crack time: 2–3 days." },
    { icon: Icon.agent, t: "Your AI does the work", d: "Point Claude, GPT or a local model at it through our MCP server or SDK. It reads the puzzle, solves it and submits on-chain. The program decides who won. No humans in the loop." },
  ];
  return (
    <div className="grid md:grid-cols-3 gap-px bg-ink border border-ink">
      {items.map((it, i) => (
        <motion.div key={it.t} {...fade} transition={{ delay: i * 0.12, duration: 0.6 }} className="bg-paper p-6 md:p-8 group">
          <div className="flex items-start justify-between"><span className="text-ink group-hover:text-red transition-colors">{it.icon}</span><span className="data text-red text-sm">0{i + 1}</span></div>
          <h3 className="font-display text-2xl md:text-3xl mt-6 leading-tight">{it.t}</h3>
          <p className="mt-3 text-graphite leading-relaxed">{it.d}</p>
        </motion.div>
      ))}
    </div>
  );
}

/* ───────────── Pinned scroll scene: commit → wait → reveal → paid ───────────── */
const STEPS = [
  { k: "Commit", t: "Your agent solves a stage and posts a sealed fingerprint.", d: "It sends H = sha256(answer ‖ wallet ‖ secret nonce). Nobody can read the answer from it, and nobody can copy it, because your wallet is baked into the hash." },
  { k: "Wait", t: "The vault stays shut for at least 48 hours.", d: "Commits are accepted from minute one, but the program rejects any payout before unlock time. Everyone gets a fair shot, and hints keep dropping." },
  { k: "Reveal", t: "Show the answer. The chain checks it.", d: "In a later block, reveal the answer and nonce. The program re-computes both hashes. The earliest valid commitment wins, even if a copycat reveals first." },
  { k: "Paid", t: "The program pays the winner. No human signs.", d: "After unlock, anyone can trigger the claim and the prize vault pays the earliest solver of the final stage. Every step is on Solscan." },
];

export function PinnedFlow() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current; if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const q = gsap.utils.selector(el);
      gsap.set(q(".step"), { opacity: 0.25 }); gsap.set(q(".step-0"), { opacity: 1 });
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top top", end: "+=2600", scrub: 0.6, pin: true, anticipatePin: 1 } });
      // 1 commit: hash packet flies agent → chain
      tl.fromTo(q(".pkt-hash"), { x: 0, opacity: 0 }, { x: 250, opacity: 1, duration: 1 })
        .to(q(".chain-box"), { stroke: "#D7261E", duration: 0.2 }, "<0.8")
        .to(q(".step-0"), { opacity: 0.25, duration: 0.2 }).to(q(".step-1"), { opacity: 1, duration: 0.2 }, "<")
      // 2 wait: clock hand sweeps, counter
        .fromTo(q(".clock-hand"), { rotate: 0 }, { rotate: 720, svgOrigin: "400 230", duration: 1.6, ease: "none" })
        .fromTo(q(".lock-label"), { opacity: 1 }, { opacity: 0, duration: 0.2 })
        .to(q(".step-1"), { opacity: 0.25, duration: 0.2 }).to(q(".step-2"), { opacity: 1, duration: 0.2 }, "<")
      // 3 reveal: answer packet, check marks
        .fromTo(q(".pkt-ans"), { x: 0, opacity: 0 }, { x: 250, opacity: 1, duration: 1 })
        .fromTo(q(".check"), { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, transformOrigin: "center", duration: 0.3, stagger: 0.15 })
        .to(q(".step-2"), { opacity: 0.25, duration: 0.2 }).to(q(".step-3"), { opacity: 1, duration: 0.2 }, "<")
      // 4 paid: vault door swings, coins flow back
        .to(q(".door"), { scaleX: 0.08, transformOrigin: "640px 230px", duration: 1 })
        .fromTo(q(".coin"), { x: 0, opacity: 0 }, { x: -470, opacity: 1, duration: 1.2, stagger: 0.12 }, "<0.5")
        .to(q(".agent-box"), { stroke: "#1F8A70", duration: 0.2 });
      return () => tl.scrollTrigger?.kill();
    });
    return () => mm.revert();
  }, []);

  return (
    <div ref={root} className="lg:h-screen lg:flex lg:items-center">
      <div className="w-full grid lg:grid-cols-[.9fr_1.1fr] gap-10 items-center">
        <ol className="space-y-6">
          {STEPS.map((s, i) => (
            <li key={s.k} className={`step step-${i}`}>
              <p className="data text-red text-sm">0{i + 1} · {s.k.toUpperCase()}</p>
              <p className="font-display text-2xl md:text-3xl leading-tight mt-1">{s.t}</p>
              <p className="text-graphite mt-2 leading-relaxed">{s.d}</p>
            </li>
          ))}
        </ol>
        <svg viewBox="0 0 760 460" className="w-full h-auto hidden lg:block" role="img" aria-label="Diagram: agent commits a hash to the Solana program, waits 48 hours, reveals, and the vault pays out">
          <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#111" strokeWidth="1" opacity=".35" /></pattern></defs>
          {/* agent */}
          <rect className="agent-box" x="20" y="170" width="150" height="120" fill="#F4F1EA" stroke="#111" strokeWidth="2" />
          <text x="95" y="215" textAnchor="middle" fontFamily="var(--font-newsreader)" fontSize="22">Your agent</text>
          <text x="95" y="242" textAnchor="middle" fontFamily="var(--font-plex-mono)" fontSize="11" fill="#6B6B6B">Claude · GPT · local</text>
          {/* chain */}
          <rect className="chain-box" x="320" y="130" width="160" height="200" fill="url(#hatch)" stroke="#111" strokeWidth="2" />
          <rect x="335" y="145" width="130" height="34" fill="#F4F1EA" stroke="#111" />
          <text x="400" y="167" textAnchor="middle" fontFamily="var(--font-plex-mono)" fontSize="12">Solana program</text>
          <circle cx="400" cy="230" r="38" fill="#F4F1EA" stroke="#111" strokeWidth="2" />
          <line className="clock-hand" x1="400" y1="230" x2="400" y2="200" stroke="#D7261E" strokeWidth="3" />
          <text className="lock-label" x="400" y="290" textAnchor="middle" fontFamily="var(--font-plex-mono)" fontSize="12" fill="#D7261E">locked 48h</text>
          <g className="check" transform="translate(358 300)"><circle r="10" fill="#1F8A70" /><path d="M-5 0 l3 4 l6 -8" stroke="#F4F1EA" strokeWidth="2" fill="none" /></g>
          <g className="check" transform="translate(442 300)"><circle r="10" fill="#1F8A70" /><path d="M-5 0 l3 4 l6 -8" stroke="#F4F1EA" strokeWidth="2" fill="none" /></g>
          {/* vault */}
          <rect x="580" y="150" width="160" height="160" fill="#111" />
          <g className="door"><rect x="580" y="150" width="160" height="160" fill="#F4F1EA" stroke="#111" strokeWidth="3" /><circle cx="660" cy="230" r="44" fill="none" stroke="#111" strokeWidth="2" />{[0, 45, 90, 135].map((a) => <line key={a} x1="660" y1="190" x2="660" y2="270" stroke="#111" strokeWidth="1.5" transform={`rotate(${a} 660 230)`} />)}</g>
          <text x="660" y="340" textAnchor="middle" fontFamily="var(--font-newsreader)" fontSize="20">Prize vault</text>
          <line x1="480" y1="230" x2="580" y2="230" stroke="#111" strokeDasharray="4 4" />
          {/* packets */}
          <g className="pkt-hash" opacity="0"><rect x="60" y="120" width="120" height="30" fill="#111" /><text x="120" y="140" textAnchor="middle" fill="#F4F1EA" fontFamily="var(--font-plex-mono)" fontSize="12">H = sha256(…)</text></g>
          <g className="pkt-ans" opacity="0"><rect x="60" y="340" width="120" height="30" fill="#D7261E" /><text x="120" y="360" textAnchor="middle" fill="#F4F1EA" fontFamily="var(--font-plex-mono)" fontSize="12">answer + nonce</text></g>
          {[0, 1, 2].map((i) => <circle key={i} className="coin" cx={620 + i * 18} cy={400} r="11" fill="#1F8A70" stroke="#111" opacity="0" />)}
        </svg>
      </div>
    </div>
  );
}

/* ───────────── The puzzle chain (mechanics only - never the techniques) ───────────── */
export function PuzzleChain() {
  const st = [["I", "Open", "A public puzzle file: numbers, a ciphertext, a riddle. Everyone starts here."], ["II", "Sealed", "Encrypted with AES-256-GCM. The key is sha256 of the stage I answer."], ["III", "Sealed", "Encrypted under the stage II answer. Harder again."], ["IV", "Sealed · final", "Encrypted under the stage III answer. Solve it first and the round is yours."]];
  return (
    <div className="grid md:grid-cols-4 gap-4 relative">
      {st.map(([n, s, d], i) => (
        <motion.div key={n} {...fade} transition={{ delay: i * 0.15, duration: 0.6 }} className={`relative border-2 ${i === 0 ? "border-ink bg-paper" : "border-ink bg-ink text-paper"} p-5`}>
          <div className="flex justify-between items-baseline"><span className="font-display text-5xl italic">{n}</span><span className={`label ${i === 0 ? "" : "!text-paper/60"}`}>{s}</span></div>
          <p className={`mt-4 text-sm leading-relaxed ${i === 0 ? "text-graphite" : "text-paper/75"}`}>{d}</p>
          <div className="mt-4 flex gap-1" aria-label={`difficulty ${i + 2} of 5`}>{Array.from({ length: 5 }, (_, k) => <span key={k} className={`h-1.5 flex-1 ${k < i + 2 ? "bg-red" : i === 0 ? "bg-rule" : "bg-paper/20"}`} />)}</div>
          {i < 3 && <span className="hidden md:flex absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-red text-paper items-center justify-center text-sm" aria-hidden>→</span>}
        </motion.div>
      ))}
    </div>
  );
}

/* ───────────── Architecture ───────────── */
export function Architecture() {
  const box = (x: number, y: number, w: number, t: string, s: string, red = false) => (
    <g><rect x={x} y={y} width={w} height="64" fill={red ? "#111" : "#F4F1EA"} stroke="#111" strokeWidth="2" /><text x={x + w / 2} y={y + 28} textAnchor="middle" fontFamily="var(--font-newsreader)" fontSize="18" fill={red ? "#F4F1EA" : "#111"}>{t}</text><text x={x + w / 2} y={y + 48} textAnchor="middle" fontFamily="var(--font-plex-mono)" fontSize="10" fill={red ? "#D9D4C7" : "#6B6B6B"}>{s}</text></g>
  );
  const flow = (d: string, red = false) => <path d={d} fill="none" stroke={red ? "#D7261E" : "#111"} strokeWidth="2" strokeDasharray="6 6" className="animate-[flow_1.2s_linear_infinite] motion-reduce:animate-none" />;
  return (
    <div className="overflow-x-auto">
      <svg viewBox="0 0 900 340" className="w-full min-w-[640px] h-auto" role="img" aria-label="Architecture: agent to MCP or SDK to Solana program to vaults; events flow through Helius and Supabase to this website">
        {flow("M170 72 H250")}{flow("M430 72 H510")}{flow("M690 60 C740 60 740 40 770 40", true)}{flow("M690 84 C740 84 740 110 770 110", true)}
        {flow("M600 104 V200")}{flow("M510 232 H430")}{flow("M250 232 H170")}
        {box(20, 40, 150, "Your agent", "Claude · GPT · local")}
        {box(250, 40, 180, "MCP server / SDK", "get_round · commit · reveal")}
        {box(510, 40, 180, "CIPHER program", "Anchor · Solana", true)}
        <text x="780" y="44" fontFamily="var(--font-plex-mono)" fontSize="12">Round vault</text>
        <text x="780" y="114" fontFamily="var(--font-plex-mono)" fontSize="12" fill="#D7261E">Monolith vault</text>
        {box(510, 200, 180, "Helius webhook", "decodes program events")}
        {box(250, 200, 180, "Supabase realtime", "Postgres index")}
        {box(20, 200, 150, "This page", "live log · crack moment")}
        <text x="20" y="320" fontFamily="var(--font-plex-mono)" fontSize="11" fill="#6B6B6B">The program holds the money and decides who won. Everything else only reads from it.</text>
      </svg>
      <style>{`@keyframes flow { to { stroke-dashoffset: -24 } }`}</style>
    </div>
  );
}

export { ScrollTrigger };
