import type { Metadata } from "next";
import { Doc } from "@/components/Doc";
import { TIMELINE, SOURCES, AARONSON_QUOTE } from "@/lib/content/sources";
import { Stamp, Sidenote } from "@/components/paper";

export const metadata: Metadata = { title: "Lore", description: "The full timeline behind CIPHER, every source linked, with what is confirmed and what is not." };

const STATUS: Record<string, { label: string; cls: string }> = {
  confirmed: { label: "CONFIRMED", cls: "text-verdigris" }, reported: { label: "REPORTED", cls: "text-ink" },
  unconfirmed: { label: "UNCONFIRMED", cls: "text-red" }, open: { label: "OPEN", cls: "text-graphite" },
};

export default function Lore() {
  return (
    <Doc art="plates/zeta_plate" kicker="Lore" title={<>The math moved. <i>Did the locks?</i></>}
      lede="A timeline of what happened, what was reported, and what is only rumor. Every line links its source. Where a claim is unconfirmed, we say so."
      margin={<>
        <Sidenote label="Editorial rule">We quote people exactly or not at all. We never say RSA &ldquo;is broken&rdquo; or that a lab &ldquo;has&rdquo; a result. Open questions are written as questions.</Sidenote>
        {!AARONSON_QUOTE.verified && <Sidenote label="Pending">Aaronson&apos;s exact wording is being checked against his original post; until then we paraphrase and link.</Sidenote>}
      </>}>
      <ol className="relative border-l-2 border-ink pl-6 space-y-12">
        {TIMELINE.map((e) => (
          <li key={e.title} className="relative">
            <span className="absolute -left-[33px] top-1.5 w-4 h-4 bg-paper border-2 border-ink rounded-full" />
            <p className="data text-sm text-graphite">{e.date} · <span className={STATUS[e.status].cls}>{STATUS[e.status].label}</span></p>
            <h2 className="font-display text-2xl md:text-3xl mt-1">{e.title}</h2>
            <p className="prose-paper mt-2">{e.body}</p>
            <p className="text-sm mt-2">{e.sources.map((s, i) => <a key={s} className="ref mr-3" href={SOURCES[s].url} target="_blank" rel="noopener noreferrer">[{i + 1}] {SOURCES[s].publisher}</a>)}</p>
          </li>
        ))}
      </ol>
      <div className="mt-16 border-t rule pt-8">
        <h2 className="font-display text-2xl">What would count as confirmation?</h2>
        <p className="prose-paper mt-3">A published factorization of RSA-2048, or a lab announcement with a verifiable artifact. Short of that, the Monolith is a public, permissionless tripwire: if someone can factor the number, the program will pay them and every visitor will watch it happen.</p>
      </div>
    </Doc>
  );
}
