"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";

/**
 * Redaction that peels off line by line. The bar is the element's own background
 * (box-decoration-break: clone), so it wraps correctly across lines; it retracts to the right.
 */
export function Redact({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.style.backgroundSize = "0% 100%"; return; }
    const t = gsap.to(el, { backgroundSize: "0% 100%", duration: 1.1, delay, ease: "power3.inOut", scrollTrigger: { trigger: el, start: "top 85%", once: true } });
    return () => { t.scrollTrigger?.kill(); t.kill(); };
  }, [delay]);
  return <span ref={ref} className="redact-ink">{children}</span>;
}

export function RedactLine({ children, i = 0 }: { children: ReactNode; i?: number }) {
  return <p><Redact delay={i * 0.18}>{children}</Redact></p>;
}

export { ScrollTrigger };
