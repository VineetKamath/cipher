"use client";
import { motion, useReducedMotion } from "framer-motion";
import manifest from "@/lib/assets-manifest.json";

const FILES: Record<string, string> = { SEALED: "stamps/sealed", UNSOLVED: "stamps/unsolved", CRACKED: "stamps/cracked", VOID: "stamps/void" };
type M = Record<string, { widths: number[] }>;

/** Rubber stamp (generated art when available) that thumps in on view. Only for real statuses. */
export function Stamp({ text, green = false, className = "", rotate = -6, size = "text-lg", w = 150 }: { text: string; green?: boolean; className?: string; rotate?: number; size?: string; w?: number }) {
  const reduce = useReducedMotion();
  const key = FILES[text]; const m = key ? (manifest as M)[key] : undefined;
  const anim = {
    initial: reduce ? { opacity: 0 } : { opacity: 0, scale: 2.2 },
    whileInView: reduce ? { opacity: 1 } : { opacity: 1, scale: 1 },
    viewport: { once: true, margin: "-10%" },
    transition: reduce ? { duration: 0.3 } : { type: "spring" as const, stiffness: 700, damping: 18, mass: 0.6 },
  };
  if (m && !green) {
    const src = `/assets/_gen/${key}-${m.widths.find((x) => x >= w * 2) ?? m.widths[m.widths.length - 1]}.webp`;
    return <motion.img src={src} alt={text} width={w} className={`inline-block mix-blend-multiply ${className}`} style={{ rotate: rotate + 6 }} {...anim} />;
  }
  return <motion.span className={`stamp ${green ? "stamp--green" : ""} ${size} ${className}`} style={{ rotate }} {...anim}>{text}</motion.span>;
}
