"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "@/lib/gsap";

/** Wraps an inline SVG; every path/line strokes itself on as you scroll it into view. */
export function InkDraw({ children, className = "", scrub = false }: { children: ReactNode; className?: string; scrub?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
    const els = Array.from(root.querySelectorAll<SVGGeometryElement>("path, line, polyline"));
    els.forEach((el) => { const L = el.getTotalLength?.() ?? 2000; el.style.setProperty("--len", String(Math.ceil(L))); });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = gsap.to(els, { strokeDashoffset: 0, duration: 2.2, ease: "power2.out", stagger: 0.08, scrollTrigger: { trigger: root, start: "top 75%", end: "bottom 40%", scrub: scrub ? 0.6 : false, once: !scrub } });
    return () => { t.scrollTrigger?.kill(); t.kill(); };
  }, [scrub]);
  return <div ref={ref} className={`ink-draw ${className}`}>{children}</div>;
}
