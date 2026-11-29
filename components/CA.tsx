"use client";
import { useEffect, useState } from "react";

/** Contract address chip. Reads /api/ca live (Upstash), polls every 15s, so `npm run ca` shows/hides it within seconds. */
export function CA({ className = "" }: { className?: string }) {
  const [ca, setCa] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/ca", { cache: "no-store" }).then((r) => r.json()).then((d) => alive && setCa(d.ca || "")).catch(() => {});
    load(); const t = setInterval(load, 15_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  if (!ca) return <p className={`label ${className}`}>CA: coming soon</p>;
  const copy = async () => { try { await navigator.clipboard.writeText(ca); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} };
  return (
    <button onClick={copy} className={`group inline-flex items-center gap-2 border border-ink px-3 py-1.5 text-left hover:bg-ink hover:text-paper transition-colors max-w-full ${className}`} aria-label="Copy contract address">
      <span className="label group-hover:!text-paper shrink-0">CA</span>
      <span className="data text-xs sm:text-sm truncate">{ca}</span>
      <span className="label group-hover:!text-paper shrink-0">{copied ? "copied" : "copy"}</span>
    </button>
  );
}
