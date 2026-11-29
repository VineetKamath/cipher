/** Riemann zeta for Re(s) > 0 via Borwein's accelerated Dirichlet-eta series (n = 60; |t| ≤ ~60 accurate). */
const N = 60;
const D: number[] = (() => {
  const d: number[] = []; let sum = 0;
  const fact = (k: number) => { let f = 1; for (let i = 2; i <= k; i++) f *= i; return f; };
  for (let i = 0; i <= N; i++) { sum += (fact(N + i - 1) * 4 ** i) / (fact(N - i) * fact(2 * i)); d.push(N * sum); }
  return d;
})();
const LN = Array.from({ length: N }, (_, k) => Math.log(k + 1));

/** Returns [re, im] of ζ(σ + it). */
export function zeta(sigma: number, t: number): [number, number] {
  let er = 0, ei = 0; const dn = D[N];
  for (let k = 0; k < N; k++) {
    const c = ((k % 2 ? 1 : -1) * (D[k] - dn)) / dn; // -(-1)^k (d_k - d_n)/d_n
    const mag = Math.exp(-sigma * LN[k]), ang = -t * LN[k]; // (k+1)^{-s}
    er += c * mag * Math.cos(ang); ei += c * mag * Math.sin(ang);
  }
  // divide by 1 - 2^{1-s}
  const m = Math.exp((1 - sigma) * Math.LN2), a = -t * Math.LN2;
  const dr = 1 - m * Math.cos(a), di = -m * Math.sin(a), den = dr * dr + di * di;
  return [(er * dr + ei * di) / den, (ei * dr - er * di) / den];
}

export const zetaAbs = (s: number, t: number) => Math.hypot(...zeta(s, t));

/** Imaginary parts of the first non-trivial zeros (all on Re(s) = 1/2). */
export const ZEROS = [14.134725, 21.02204, 25.010858, 30.424876, 32.935062, 37.586178, 40.918719, 43.327073, 48.005151, 49.773832];
