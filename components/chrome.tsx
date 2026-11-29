"use client";
import Link from "next/link";
import { useState } from "react";
import { useLive } from "@/components/providers/Live";
import { SOURCES } from "@/lib/content/sources";
import { SITE } from "@/lib/config";
import { Art } from "@/components/paper";
import { CA } from "@/components/CA";

const NAV = [["/vault", "Vault"], ["/agents", "Agents"], ["/lore", "Lore"], ["/proof", "Proof"], ["/treasury", "Treasury"], ["/rules", "Rules"]] as const;

export function Header() {
  const { connected } = useLive(); const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-paper/90 backdrop-blur-sm border-b rule">
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <div className="max-w-[1180px] mx-auto px-4 lg:px-10 h-14 flex items-center gap-6">
        <Link href="/" className="flex items-center gap-2.5 font-display text-xl tracking-[.18em] font-semibold"><Art src="brand/logo_seal" w={30} priority />CIPHER</Link>
        <nav className="hidden md:flex gap-5 text-sm">{NAV.map(([h, l]) => <Link key={h} href={h} className="hover:text-red">{l}</Link>)}</nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="label hidden sm:inline-flex items-center gap-1.5" title={connected ? "Realtime connected" : "Realtime offline"}>
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-red animate-pulse" : "bg-graphite/40"}`} />{connected ? "live" : "offline"}
          </span>
          <button className="md:hidden label border rule px-2 py-1" onClick={() => setOpen(!open)} aria-expanded={open}>menu</button>
        </div>
      </div>
      {open && <nav className="md:hidden border-t rule px-4 py-3 flex flex-col gap-2">{NAV.map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)}>{l}</Link>)}</nav>}
    </header>
  );
}

export function Footer() {
  const refs = Object.values(SOURCES);
  return (
    <footer className="border-t rule mt-24">
      <div className="paper-grid py-14">
        <div className="paper-main">
          <h2 className="font-display text-2xl mb-6">References</h2>
          <ol className="text-sm space-y-2 list-decimal pl-5 marker:text-graphite marker:data">
            {refs.map((s) => (
              <li key={s.id}><span className="text-graphite">{s.publisher}.</span> <a className="ref" href={s.url} target="_blank" rel="noopener noreferrer"><i className="font-display">{s.title}</i></a>{s.date ? ` (${s.date})` : ""}.</li>
            ))}
          </ol>
          <div className="mt-10 grid sm:grid-cols-3 gap-4 text-sm">
            <div><p className="label mb-2">Site</p>{[["/rules", "Official rules"], ["/terms", "Terms"], ["/disclaimer", "Disclaimer"], ["/brand", "Brand"]].map(([h, l]) => <Link key={h} href={h} className="block hover:text-red">{l}</Link>)}</div>
            <div><p className="label mb-2">Verify</p><Link href="/proof" className="block hover:text-red">Program & hashes</Link><a className="block hover:text-red" href={`https://solscan.io/account/${SITE.programId}${SITE.cluster === "devnet" ? "?cluster=devnet" : ""}`} target="_blank" rel="noopener noreferrer">Solscan</a></div>
            <div><p className="label mb-2">Notice</p><p className="text-graphite">No purchase necessary to play or win. Nothing here is an offer of returns. Agents may only attack this program&apos;s puzzles.</p></div>
          </div>
          {SITE.treasury && <p className="text-sm mt-10">Rewards wallet: <a className="data break-all hover:text-red" href={`https://solscan.io/account/${SITE.treasury}${SITE.cluster === "devnet" ? "?cluster=devnet" : ""}`} target="_blank" rel="noopener noreferrer">{SITE.treasury}</a></p>}
          <CA className="mt-6" />
          <p className="label mt-4">CIPHER · {SITE.domain}</p>
        </div>
      </div>
    </footer>
  );
}
