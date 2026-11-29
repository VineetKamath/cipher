"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/** All sound is synthesised with WebAudio (no recorded/copyrighted audio). Muted by default. */
type Kind = "type" | "stamp" | "seal" | "vault";
const SoundCtx = createContext<{ muted: boolean; toggle: () => void; play: (k: Kind) => void }>({ muted: true, toggle: () => {}, play: () => {} });
export const useSound = () => useContext(SoundCtx);

function noise(ac: AudioContext, dur: number) {
  const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate); const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(); s.buffer = b; return s;
}
function synth(ac: AudioContext, k: Kind) {
  const t = ac.currentTime, out = ac.createGain(); out.connect(ac.destination);
  if (k === "type") { const n = noise(ac, 0.03), f = ac.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 2500; out.gain.value = 0.15; n.connect(f).connect(out); n.start(t); }
  if (k === "stamp") { const o = ac.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.18); out.gain.setValueAtTime(0.6, t); out.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(out); o.start(t); o.stop(t + 0.3); const n = noise(ac, 0.08); const g = ac.createGain(); g.gain.value = 0.3; n.connect(g).connect(ac.destination); n.start(t); }
  if (k === "seal") { for (let i = 0; i < 5; i++) { const n = noise(ac, 0.04), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "bandpass"; f.frequency.value = 1200 + Math.random() * 2000; g.gain.value = 0.25; n.connect(f).connect(g).connect(ac.destination); n.start(t + i * 0.035); } }
  if (k === "vault") { const o = ac.createOscillator(), o2 = ac.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(55, t); o.frequency.linearRampToValueAtTime(38, t + 1.6); o2.frequency.value = 27.5; const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 220; out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.5, t + 0.2); out.gain.exponentialRampToValueAtTime(0.001, t + 2); o.connect(f); o2.connect(f); f.connect(out); o.start(t); o2.start(t); o.stop(t + 2.1); o2.stop(t + 2.1); }
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const [muted, setMuted] = useState(true);
  const ac = useRef<AudioContext | null>(null);
  useEffect(() => { try { setMuted(localStorage.getItem("cipher:sound") !== "on"); } catch {} }, []);
  const toggle = () => {
    setMuted((m) => { const next = !m; try { localStorage.setItem("cipher:sound", next ? "off" : "on"); } catch {} if (!next) ac.current ??= new AudioContext(); return next; });
  };
  const play = (k: Kind) => { if (muted) return; try { ac.current ??= new AudioContext(); synth(ac.current, k); } catch {} };
  return <SoundCtx.Provider value={{ muted, toggle, play }}>{children}</SoundCtx.Provider>;
}
