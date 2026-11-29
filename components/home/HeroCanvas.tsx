"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const ZetaSurface = dynamic(() => import("./ZetaSurface"), { ssr: false });

/** three.js is loaded ONLY here, after first idle, and skipped for reduced-motion / no-WebGL. */
export function HeroCanvas() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const gl = (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })();
    if (!gl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const go = () => setReady(true);
    if (w.requestIdleCallback) w.requestIdleCallback(go); else setTimeout(go, 300);
  }, []);
  return (
    <div className="relative w-full h-full">
      {ready ? <ZetaSurface /> : <img src="/zeta-static.svg" alt="" aria-hidden className="absolute inset-0 w-full h-full object-contain opacity-60" />}
    </div>
  );
}
