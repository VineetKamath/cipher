"use client";
import { useState } from "react";
import { SITE } from "@/lib/config";

/** Contract address chip with copy. Shows "coming soon" until NEXT_PUBLIC_CIPHER_MINT is set (npm run ca -- <mint>). */
export function CA({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  if (!SITE.mint) return <p className={`label ${className}`}>CA: coming soon</p>;
  const copy = async () => { try { await navigator.clipboard.writeText(SITE.mint); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} };
  return (
    <button onClick={copy} className={`group inline-flex items-center gap-2 border border-ink px-3 py-1.5 text-left hover:bg-ink hover:text-paper transition-colors max-w-full ${className}`} aria-label="Copy contract address">
      <span className="label group-hover:!text-paper shrink-0">CA</span>
      <span className="data text-xs sm:text-sm truncate">{SITE.mint}</span>
      <span className="label group-hover:!text-paper shrink-0">{copied ? "copied" : "copy"}</span>
    </button>
  );
}
