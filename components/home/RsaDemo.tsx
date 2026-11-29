"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// ── tiny bigint toolkit (browser) ──
const rnd = (bits: number) => { const a = new Uint32Array(Math.ceil(bits / 32)); crypto.getRandomValues(a); let x = 0n; a.forEach((v) => (x = (x << 32n) | BigInt(v))); return (x >> BigInt(a.length * 32 - bits)) | (1n << BigInt(bits - 1)) | 1n; };
const mpow = (b: bigint, e: bigint, m: bigint) => { let r = 1n; b %= m; while (e) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; };
const isPrime = (n: bigint) => { if (n < 4n) return n > 1n; for (const p of [2n, 3n, 5n, 7n, 11n, 13n]) if (n % p === 0n) return n === p; let d = n - 1n, s = 0; while (!(d & 1n)) { d >>= 1n; s++; } for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n]) { let x = mpow(a, d, n); if (x === 1n || x === n - 1n) continue; let ok = false; for (let i = 1; i < s; i++) { x = (x * x) % n; if (x === n - 1n) { ok = true; break; } } if (!ok) return false; } return true; };
const prime = (bits: number) => { for (;;) { const c = rnd(bits); if (isPrime(c)) return c; } };
const gcd = (a: bigint, b: bigint) => { while (b) [a, b] = [b, a % b]; return a; };
/** Pollard's rho (Brent-lite), yields to the UI every chunk. */
async function rho(n: bigint, onTick: (it: number) => void): Promise<bigint> {
  for (let c = 1n; ; c++) {
    let x = 2n, y = 2n, d = 1n, it = 0;
    const f = (v: bigint) => (v * v + c) % n;
    while (d === 1n) {
      x = f(x); y = f(f(y)); d = gcd(x > y ? x - y : y - x, n);
      if (++it % 4000 === 0) { onTick(it); await new Promise((r) => setTimeout(r)); }
    }
    if (d !== n) return d;
  }
}

const SIZES = [16, 24, 32, 40] as const; // bits per prime

export function RsaDemo() {
  const [bits, setBits] = useState<number>(24);
  const [pq, setPq] = useState<{ p: bigint; q: bigint; N: bigint } | null>(null);
  const [run, setRun] = useState<{ state: "idle" | "running" | "done"; ms: number; it: number; f?: bigint }>({ state: "idle", ms: 0, it: 0 });

  const make = () => { const p = prime(bits), q = prime(bits); setPq({ p, q, N: p * q }); setRun({ state: "idle", ms: 0, it: 0 }); };
  const factor = async () => {
    if (!pq) return; const t = performance.now(); setRun({ state: "running", ms: 0, it: 0 });
    const f = await rho(pq.N, (it) => setRun({ state: "running", ms: performance.now() - t, it }));
    setRun({ state: "done", ms: performance.now() - t, it: 0, f });
  };
  const digits = pq ? pq.N.toString().length : 0;

  return (
    <div className="grid lg:grid-cols-2 gap-8">
      <div className="border border-ink p-5 md:p-7 bg-paper">
        <p className="label">Try it · runs in your browser</p>
        <p className="font-display text-2xl mt-2">1. Pick two secret primes. Multiplying them is instant.</p>
        <div className="flex flex-wrap gap-2 mt-4" role="radiogroup" aria-label="Prime size">
          {SIZES.map((b) => <button key={b} role="radio" aria-checked={bits === b} onClick={() => setBits(b)} className={`data text-sm px-3 py-1.5 border ${bits === b ? "bg-ink text-paper border-ink" : "border-rule hover:border-ink"}`}>{b}-bit</button>)}
          <button onClick={make} className="bg-red text-paper px-4 py-1.5 text-sm font-medium ml-auto">Generate p, q</button>
        </div>
        <AnimatePresence mode="wait">
          {pq && (
            <motion.div key={pq.N.toString()} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="data text-sm mt-5 space-y-1 break-all">
              <p><span className="text-graphite">p =</span> {pq.p.toString()}</p>
              <p><span className="text-graphite">q =</span> {pq.q.toString()}</p>
              <p className="pt-2 border-t rule"><span className="text-red">N = p·q =</span> {pq.N.toString()} <span className="text-graphite">({digits} digits)</span></p>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="font-display text-2xl mt-7">2. Now forget p and q. Get them back from N alone.</p>
        <button disabled={!pq || run.state === "running"} onClick={factor} className="mt-4 bg-ink text-paper px-5 py-2.5 text-sm font-medium disabled:opacity-40">{run.state === "running" ? "Factoring…" : "Factor N"}</button>
        <div className="data text-sm mt-4 min-h-[3rem]" aria-live="polite">
          {run.state === "running" && <p>{(run.ms / 1000).toFixed(2)} s · {run.it.toLocaleString()} steps<span className="caret" /></p>}
          {run.state === "done" && run.f && <p className="text-verdigris">Found {run.f.toString()} × {(pq!.N / run.f).toString()} in {(run.ms / 1000).toFixed(2)} s.</p>}
        </div>
      </div>

      <div className="flex flex-col justify-center">
        <p className="font-display text-3xl md:text-4xl leading-tight">{run.state === "done" ? <>Your browser just factored a {digits}-digit number.</> : <>Small numbers fall in seconds.</>}<br /><span className="text-red italic">RSA-2048 has 617 digits.</span></p>
        <p className="mt-5 text-lg leading-relaxed">Every extra digit makes factoring much harder. The largest RSA challenge number ever factored publicly, RSA-250 (250 digits), took roughly 2,700 CPU core-years in 2020. RSA-2048 is far larger, and its factors were never published. The people who made it destroyed them.</p>
        <p className="mt-4 text-lg leading-relaxed">That&apos;s the lock on the Monolith. The program pays whoever submits <i>p</i> and <i>q</i>, and checks <span className="data">p × q = N</span> on-chain. If AI can really break RSA, this is where you&apos;d see it first.</p>
        <div className="mt-6 grid grid-cols-3 gap-px bg-rule border rule text-center">
          {[["~20", "digits: your browser"], ["250", "digits: record (2020)"], ["617", "digits: the Monolith"]].map(([a, b], i) => (
            <div key={b} className="bg-paper p-3"><p className={`data text-2xl ${i === 2 ? "text-red" : ""}`}>{a}</p><p className="label mt-1 !normal-case !tracking-normal">{b}</p></div>
          ))}
        </div>
      </div>
    </div>
  );
}
