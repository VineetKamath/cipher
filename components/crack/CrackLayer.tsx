"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLive, useNow, type LiveEvent } from "@/components/providers/Live";
import { useSound } from "@/components/providers/Sound";
import { hms, short } from "@/lib/format";

type Crack = { kind: "stage" | "round"; round: number; stage: number; solver: string; claimableAt: number } | null;
type Mono = { solver: string; p: string; q: string } | null;

/**
 * THE CRACK MOMENT - on every open page, when the program emits StageSolved / RoundClaimed / MonolithOpening.
 * Paper shudders, red CRACKED stamp thumps, wax seal splits, vault door swings, verdigris floods.
 */
export function CrackLayer() {
  const { on } = useLive(); const { play } = useSound(); const reduce = useReducedMotion();
  const [crack, setCrack] = useState<Crack>(null);
  const [mono, setMono] = useState<Mono>(null);
  const now = useNow();

  useEffect(() => on((e: LiveEvent) => {
    if (e.name === "StageSolved" && e.data.leader) {
      setCrack({ kind: e.data.is_final ? "round" : "stage", round: Number(e.data.round_id), stage: Number(e.data.stage), solver: e.data.solver, claimableAt: Number(e.data.claimable_at) * 1000 });
      if (!reduce) { document.body.classList.add("shudder"); setTimeout(() => document.body.classList.remove("shudder"), 1100); }
      play("seal"); setTimeout(() => play("stamp"), 350); if (e.data.is_final) setTimeout(() => play("vault"), 900);
      setTimeout(() => setCrack(null), 14000);
    }
    if (e.name === "MonolithOpening" && e.data.leader) { setMono({ solver: e.data.solver, p: e.data.p, q: e.data.q }); play("vault"); }
  }), [on, play, reduce]);

  return (
    <>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" /><feDisplacementMap in="SourceGraphic" scale="2.5" /></filter>
      </svg>
      <AnimatePresence>
        {crack && (
          <motion.div role="alert" aria-live="assertive" className="fixed inset-x-0 top-16 z-50 flex justify-center px-4 pointer-events-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="pointer-events-auto bg-paper border-2 border-ink shadow-[6px_6px_0_#111] max-w-xl w-full p-5 relative overflow-hidden">
              <motion.div className="absolute inset-0 bg-verdigris/10 origin-left" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: reduce ? 0.2 : 1.4, ease: "easeOut" }} />
              <div className="relative flex gap-5 items-center">
                <SealSplit reduce={!!reduce} />
                {crack.kind === "round" && <VaultDoor reduce={!!reduce} />}
                <div className="min-w-0">
                  <motion.span className="stamp text-2xl inline-block" initial={reduce ? { opacity: 0 } : { scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 0.95 }} transition={{ type: "spring", stiffness: 600, damping: 16, delay: 0.3 }}>CRACKED</motion.span>
                  <p className="font-display text-lg mt-3">Round {crack.round}{crack.kind === "stage" ? `, stage ${crack.stage + 1}` : " - final stage"}</p>
                  <p className="data text-sm">Solved by <span className="text-verdigris">{short(crack.solver, 6)}</span>{crack.kind === "round" && <> - payout unlocks in <b className="text-red">{hms((crack.claimableAt - now) / 1000)}</b></>}</p>
                </div>
              </div>
              <button className="absolute top-2 right-3 label hover:text-ink" onClick={() => setCrack(null)} aria-label="Dismiss">close ×</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{mono && <MonolithTakeover m={mono} onClose={() => setMono(null)} reduce={!!reduce} />}</AnimatePresence>
    </>
  );
}

function SealSplit({ reduce }: { reduce: boolean }) {
  const half = (d: string, dir: number) => (
    <motion.path d={d} fill="#D7261E" initial={{ x: 0, rotate: 0 }} animate={reduce ? {} : { x: dir * 7, rotate: dir * 14 }} transition={{ delay: 0.15, type: "spring", stiffness: 200 }} style={{ transformOrigin: "40px 40px" }} />
  );
  return (
    <svg viewBox="0 0 80 80" className="w-16 h-16 shrink-0" aria-hidden>
      {half("M40 4 C18 4 4 18 4 40 C4 62 18 76 40 76 L36 60 L44 48 L34 36 L42 22 Z", -1)}
      {half("M40 4 C62 4 76 18 76 40 C76 62 62 76 40 76 L36 60 L44 48 L34 36 L42 22 Z", 1)}
      <circle cx="40" cy="34" r="5" fill="#F4F1EA" /><path d="M37 38 L43 38 L41 52 L39 52 Z" fill="#F4F1EA" />
    </svg>
  );
}

function VaultDoor({ reduce }: { reduce: boolean }) {
  return (
    <div className="w-16 h-16 shrink-0 [perspective:300px]" aria-hidden>
      <svg viewBox="0 0 80 80" className="absolute w-16 h-16"><rect x="6" y="6" width="68" height="68" fill="#111" /></svg>
      <motion.svg viewBox="0 0 80 80" className="w-16 h-16 origin-left" initial={{ rotateY: 0 }} animate={reduce ? { opacity: 0.4 } : { rotateY: -75 }} transition={{ delay: 0.9, duration: 1.6, ease: [0.3, 0, 0.2, 1] }}>
        <rect x="6" y="6" width="68" height="68" fill="#F4F1EA" stroke="#111" strokeWidth="2.5" />
        <circle cx="40" cy="40" r="20" fill="none" stroke="#111" strokeWidth="2" />
        {[0, 45, 90, 135].map((a) => <line key={a} x1="40" y1="22" x2="40" y2="58" stroke="#111" strokeWidth="1.5" transform={`rotate(${a} 40 40)`} />)}
        <circle cx="40" cy="40" r="4" fill="#111" />
      </motion.svg>
    </div>
  );
}

function MonolithTakeover({ m, onClose, reduce }: { m: NonNullable<Mono>; onClose: () => void; reduce: boolean }) {
  const p = BigInt("0x" + m.p).toString(), q = BigInt("0x" + m.q).toString();
  const lines = [`p = ${p}`, "", `q = ${q}`].join("\n").match(/.{1,64}/gs) ?? [];
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setInterval(() => setShown((s) => (s >= lines.length ? s : s + 1)), reduce ? 0 : 140); return () => clearInterval(t); }, [lines.length, reduce]);
  return (
    <motion.div className="fixed inset-0 z-[60] bg-ink text-paper overflow-auto" role="dialog" aria-modal aria-label="The Monolith has opened"
      initial={reduce ? { opacity: 0 } : { clipPath: "circle(0% at 50% 50%)" }} animate={reduce ? { opacity: 1 } : { clipPath: "circle(150% at 50% 50%)" }} transition={{ duration: reduce ? 0.3 : 2.4, ease: "easeIn" }}>
      <div className="max-w-3xl mx-auto px-4 py-16">
        <p className="label !text-red">Program event · MonolithOpening</p>
        <h2 className="font-display text-4xl md:text-6xl mt-3">RSA-2048 has been factored.</h2>
        <p className="mt-3 text-paper/70">Submitted by <span className="data">{m.solver}</span>. Verified on-chain: p · q = N. Payout after the 24h priority window.</p>
        <pre className="data text-xs md:text-sm mt-10 whitespace-pre-wrap break-all leading-relaxed">{lines.slice(0, shown).join("\n")}<span className="caret" /></pre>
        <button onClick={onClose} className="mt-10 label !text-paper border border-paper/40 px-3 py-2">return to paper</button>
      </div>
    </motion.div>
  );
}
