"use client";
import { motion, useReducedMotion } from "framer-motion";

const IMG: Record<string, string> = { SEALED: "stamps/sealed", UNSOLVED: "stamps/unsolved", CRACKED: "stamps/cracked", VOID: "stamps/void" };

/** Rubber stamp that thumps in when it enters the viewport. */
export function Stamp({ text, green = false, className = "", rotate = -6, size = "text-lg" }: { text: string; green?: boolean; className?: string; rotate?: number; size?: string }) {
  const reduce = useReducedMotion();
  void IMG;
  return (
    <motion.span
      className={`stamp ${green ? "stamp--green" : ""} ${size} ${className}`}
      style={{ rotate }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 2.4 }}
      whileInView={reduce ? { opacity: 0.9 } : { opacity: 0.9, scale: 1 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={reduce ? { duration: 0.3 } : { type: "spring", stiffness: 700, damping: 18, mass: 0.6 }}
    >
      {text}
    </motion.span>
  );
}
