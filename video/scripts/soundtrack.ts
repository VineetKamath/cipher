/**
 * Original score + sound design, synthesised from scratch (no samples, no licensed audio).
 * D minor. Dm → Bb → Gm → A (tension) → silence → Dm(add9) resolve. Writes public/soundtrack.wav (44.1k, 24-bit stereo).
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { DURATION, CUE, TICKS, SCENES } from "../src/cues";

const SR = 44100, N = Math.ceil(DURATION * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const send = new Float32Array(N); // reverb send (mono)
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const S = (t: number) => Math.floor(t * SR);
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function add(i: number, v: number, pan = 0, rev = 0.2) {
  if (i < 0 || i >= N) return;
  L[i] += v * Math.cos((pan + 1) * Math.PI / 4); R[i] += v * Math.sin((pan + 1) * Math.PI / 4); send[i] += v * rev;
}

// ── PAD: detuned saws → resonant-ish lowpass, slow swells ──
function pad(t0: number, t1: number, notes: number[], gain: number, cut0: number, cut1: number, atk = 2, rel = 2.5) {
  const voices = notes.flatMap((n, k) => [-0.12, 0.12].map((d) => ({ f: hz(n) * 2 ** (d / 12), ph: Math.random(), pan: (k / notes.length - 0.5) * 1.2 + d * 2 })));
  let lp1 = 0, lp2 = 0;
  for (let i = S(t0); i < Math.min(N, S(t1 + rel)); i++) {
    const t = i / SR, u = (t - t0) / (t1 - t0);
    let env = Math.min(1, (t - t0) / atk); if (t > t1) env *= Math.max(0, 1 - (t - t1) / rel);
    let x = 0;
    for (const v of voices) { v.ph += v.f / SR; v.ph -= Math.floor(v.ph); x += 2 * v.ph - 1; }
    const cut = cut0 + (cut1 - cut0) * Math.min(1, Math.max(0, u)) + 60 * Math.sin(t * 0.7);
    const a = 1 - Math.exp(-2 * Math.PI * cut / SR);
    lp1 += a * (x - lp1); lp2 += a * (lp1 - lp2);
    const y = lp2 * env * gain / voices.length;
    add(i, y, Math.sin(t * 0.3) * 0.3, 0.45);
  }
}

// ── SUB heartbeat ──
function beat(t: number, g = 0.9) {
  for (let i = 0; i < SR * 0.7; i++) {
    const s = i / SR, f = 38 + 34 * Math.exp(-s * 18), env = Math.exp(-s * 6) * Math.min(1, s * 400);
    add(S(t) + i, Math.sin(2 * Math.PI * f * s) * env * g, 0, 0.05);
  }
}
const pulse = (t0: number, t1: number, bpm0: number, bpm1: number, g: number) => {
  let t = t0; while (t < t1) { const u = (t - t0) / (t1 - t0); beat(t, g); beat(t + 0.22, g * 0.55); t += 60 / (bpm0 + (bpm1 - bpm0) * u); }
};

// ── IMPACT: boom + filtered noise body + reverb tail ──
function impact(t: number, g = 1, dark = 1) {
  let lp = 0;
  for (let i = 0; i < SR * 2.5; i++) {
    const s = i / SR, f = 30 + 70 * Math.exp(-s * 9);
    const boom = Math.sin(2 * Math.PI * f * s) * Math.exp(-s * 2.2);
    lp += (0.08 / dark) * (rnd() - lp);
    const body = lp * Math.exp(-s * 5) * 2.2;
    add(S(t) + i, (boom * 0.9 + body) * g, 0, 0.6);
  }
}

// ── TYPEWRITER tick ──
function tick(t: number, g = 0.28) {
  let hp = 0, prev = 0; const f0 = 1800 + rnd() * 600, pan = rnd() * 0.4;
  for (let i = 0; i < SR * 0.05; i++) {
    const s = i / SR, n = rnd(); hp = 0.85 * (hp + n - prev); prev = n;
    const click = Math.sin(2 * Math.PI * f0 * s) * Math.exp(-s * 300);
    add(S(t) + i, (hp * Math.exp(-s * 140) * 0.6 + click * 0.5) * g, pan, 0.15);
  }
}

// ── STAMP thump ──
function stamp(t: number, g = 1) {
  for (let i = 0; i < SR * 0.6; i++) {
    const s = i / SR, f = 48 + 110 * Math.exp(-s * 30);
    add(S(t) + i, (Math.sin(2 * Math.PI * f * s) * Math.exp(-s * 9) + rnd() * Math.exp(-s * 60) * 0.5) * g, 0, 0.35);
  }
}

// ── SEAL ping (glassy bell, for each unlocked stage) ──
function ping(t: number, midi: number, g = 0.22, pan = 0) {
  const f = hz(midi);
  for (let i = 0; i < SR * 2.2; i++) {
    const s = i / SR, e = Math.exp(-s * 2.4) * Math.min(1, s * 800);
    add(S(t) + i, (Math.sin(2 * Math.PI * f * s) + 0.4 * Math.sin(2 * Math.PI * f * 2.76 * s) * Math.exp(-s * 4) + 0.2 * Math.sin(2 * Math.PI * f * 5.4 * s) * Math.exp(-s * 7)) * e * g, pan, 0.6);
  }
}

// ── WAX CRACK ──
function crack(t: number, g = 0.9) {
  for (let k = 0; k < 9; k++) {
    const t0 = t + k * 0.018 + rnd() * 0.01, f = 900 + Math.abs(rnd()) * 3000; let bp = 0, lp = 0;
    for (let i = 0; i < SR * 0.05; i++) {
      const s = i / SR, n = rnd(); lp += 0.3 * (n - lp); bp = n - lp;
      add(S(t0) + i, (bp * 0.8 + Math.sin(2 * Math.PI * f * s) * 0.3) * Math.exp(-s * 90) * g * (1 - k / 12), rnd() * 0.6, 0.3);
    }
  }
}

// ── VAULT RELEASE: metallic clunks + bolt slide + hiss ──
function vault(t: number, g = 1) {
  const partials = [92, 151, 233, 377, 611];
  for (let c = 0; c < 3; c++) {
    const tc = t + c * 0.16;
    for (let i = 0; i < SR * 1.8; i++) {
      const s = i / SR; let x = 0;
      partials.forEach((p, k) => (x += Math.sin(2 * Math.PI * p * (1 + c * 0.03) * s) * Math.exp(-s * (3 + k * 2)) / (k + 1)));
      add(S(tc) + i, x * 0.5 * g * (c === 2 ? 1.3 : 0.7) * Math.min(1, s * 600), (c - 1) * 0.3, 0.5);
    }
  }
  let lp = 0;
  for (let i = 0; i < SR * 3; i++) { const s = i / SR; lp += 0.02 * (rnd() - lp); add(S(t + 0.4) + i, lp * 3 * Math.sin(Math.PI * Math.min(1, s / 3)) * g, 0, 0.5); }
}

// ── RISER: noise sweep + glide ──
function riser(t0: number, t1: number, g = 0.6) {
  let lp = 0, ph = 0;
  for (let i = S(t0); i < S(t1); i++) {
    const u = (i - S(t0)) / (S(t1) - S(t0)), cut = 200 + 7000 * u * u, a = 1 - Math.exp(-2 * Math.PI * cut / SR);
    lp += a * (rnd() - lp); ph += (180 + 700 * u * u) / SR;
    add(i, (lp * 0.7 + Math.sin(2 * Math.PI * ph) * 0.25) * u ** 2.2 * g, Math.sin(u * 20) * 0.4, 0.3);
  }
}

// ══════════ SCORE ══════════
// D2=38 F2=41 A2=45 Bb1=34 G1=31 A1=33 D3=50
pad(0.3, 10.5, [26, 38, 45, 53], 0.55, 180, 650, 3);         // Dm (low, dark)
pad(10.5, 22, [22, 34, 41, 50, 53], 0.6, 300, 1100, 1.2);     // Bb
pad(22, 34, [19, 31, 38, 46, 50], 0.6, 400, 1400, 1.2);       // Gm
pad(34, 42.3, [21, 33, 40, 49, 52, 57], 0.7, 600, 2600, 1);   // A (dominant tension), cuts out before the crack
pad(44.2, 48, [26, 38, 45, 50, 52, 57], 0.65, 1800, 500, 0.05, 2.5); // Dm(add9) resolve on the logo

pulse(5.0, 15.4, 58, 66, 0.55);
pulse(22.0, 34, 72, 84, 0.65);
pulse(34, 42.3, 92, 128, 0.75);

[CUE.hitZeta, CUE.hitEngine, CUE.hitDigits, CUE.hitMonolith].forEach((t, k) => impact(t, 0.9 + k * 0.05, 1 + k * 0.3));
impact(CUE.locks, 1.05, 1.6);
impact(CUE.rsaTitle, 1.0, 2);
TICKS.forEach((t) => tick(t));
stamp(CUE.stampUnsolved, 1.1);
CUE.seals.forEach((t, k) => { stamp(t, 0.45); ping(t + 0.02, [74, 77, 81, 86][k], 0.2, [-0.5, -0.15, 0.15, 0.5][k]); });
ping(CUE.agents1, 69, 0.15, -0.3); ping(CUE.agents2, 74, 0.15, 0.3);
riser(CUE.riserStart, CUE.crack, 0.7);
crack(CUE.crack, 1); stamp(CUE.crack + 0.05, 1.2); vault(CUE.crack + 0.15, 1); impact(CUE.crack, 1.3, 1.2);
stamp(CUE.logo, 1.2); impact(CUE.logo, 1.15, 2.5);
ping(CUE.title, 62, 0.14, 0); ping(CUE.url, 69, 0.1, 0);
void SCENES;

// ── Reverb (Schroeder: 4 combs + 2 allpass, decorrelated L/R) ──
function verb(input: Float32Array, combs: number[], aps: number[], fb = 0.82, damp = 0.35) {
  const out = new Float32Array(N);
  for (const d0 of combs) {
    const d = Math.floor(d0 * SR / 44100), buf = new Float32Array(d); let idx = 0, lp = 0;
    for (let i = 0; i < N; i++) { const y = buf[idx]; lp = y * (1 - damp) + lp * damp; buf[idx] = input[i] + lp * fb; idx = (idx + 1) % d; out[i] += y / combs.length; }
  }
  for (const d of aps) {
    const buf = new Float32Array(d); let idx = 0;
    for (let i = 0; i < N; i++) { const b = buf[idx], y = -out[i] + b; buf[idx] = out[i] + b * 0.5; out[i] = y; idx = (idx + 1) % d; }
  }
  return out;
}
const vl = verb(send, [1557, 1617, 1491, 1422], [225, 556]);
const vr = verb(send, [1580, 1640, 1514, 1445], [248, 579]);
for (let i = 0; i < N; i++) { L[i] += vl[i] * 0.55; R[i] += vr[i] * 0.55; }

// ── Master: soft clip, fade, normalize to -1 dBFS ──
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR, fade = Math.min(1, t / 0.3) * Math.min(1, (DURATION - t) / 1.2);
  L[i] = Math.tanh(L[i] * 0.9) * fade; R[i] = Math.tanh(R[i] * 0.9) * fade;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const norm = 0.89 / peak;

// ── 24-bit WAV ──
const bytes = N * 2 * 3, buf = Buffer.alloc(44 + bytes);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + bytes, 4); buf.write("WAVE", 8); buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 6, 28); buf.writeUInt16LE(6, 32); buf.writeUInt16LE(24, 34); buf.write("data", 36); buf.writeUInt32LE(bytes, 40);
let o = 44;
for (let i = 0; i < N; i++) for (const ch of [L, R]) { const v = Math.max(-8388608, Math.min(8388607, Math.round(ch[i] * norm * 8388607))); buf.writeIntLE(v, o, 3); o += 3; }
mkdirSync("public", { recursive: true });
writeFileSync("public/soundtrack.wav", buf);
console.log(`soundtrack.wav ${DURATION}s, peak normalised (gain ${norm.toFixed(2)})`);
