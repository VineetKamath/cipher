import type { Metadata } from "next";
import { Doc, H2 } from "@/components/Doc";
import { Plate, Stamp, Art } from "@/components/paper";

export const metadata: Metadata = { title: "Brand", description: "CIPHER brand kit: palette, type, stamps, engraved plates and downloads." };

const COLORS = [["Paper", "#F4F1EA"], ["Ink", "#111111"], ["Graphite", "#6B6B6B"], ["Rules", "#D9D4C7"], ["Red ink", "#D7261E"], ["Verdigris", "#1F8A70"]];
const PLATES = ["brand/logo_seal", "plates/vault_engraving", "plates/engine", "plates/zeta_plate", "plates/monolith", "plates/keyhole", "plates/broken_seal", "banner/x_header"];

export default function Brand() {
  return (
    <Doc kicker="Brand" title="Brand kit" lede="Light mode only. 19th-century scientific engraving. One accent: red ink. Verdigris appears only when something is cracked.">
      <H2>Palette</H2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{COLORS.map(([n, h]) => <div key={n} className="border rule"><div className="h-20" style={{ background: h }} /><p className="p-2 text-sm">{n} <span className="data text-graphite">{h}</span></p></div>)}</div>
      <H2>Type</H2>
      <p className="font-display text-5xl">Newsreader <i>italic</i></p>
      <p className="data text-lg mt-2">IBM Plex Mono - live data, hashes, labels</p>
      <p className="text-lg mt-2">Inter - interface</p>
      <H2>Stamps</H2>
      <div className="flex flex-wrap gap-6 py-4"><Stamp text="SEALED" /><Stamp text="UNSOLVED" /><Stamp text="CRACKED" green /><Stamp text="VOID" /></div>
      <H2>Plates</H2>
      <div className="grid sm:grid-cols-2 gap-6">{PLATES.map((p) => <figure key={p}><Plate src={p} alt={p} /><figcaption className="label mt-1"><a className="hover:text-red" href={`/assets/${p}.png`} download>{p}.png ↓</a></figcaption></figure>)}</div>
      <H2>Icons</H2>
      <div className="flex flex-wrap gap-6">{["agent", "attempt", "stage", "hint", "seal", "unseal", "proof", "treasury", "monolith"].map((i) => <figure key={i} className="text-center"><Art src={`icons/${i}`} w={72} /><figcaption className="label mt-1">{i}</figcaption></figure>)}</div>
      <H2>Agent sigils</H2>
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-4">{Array.from({ length: 16 }, (_, i) => <Art key={i} src={`agents/sigil_${String(i + 1).padStart(2, "0")}`} w={80} className="w-full h-auto" />)}</div>
      <H2>Usage</H2>
      <p className="max-w-prose">The wordmark is set in Newsreader with wide tracking. Never use any real person&apos;s likeness. Never imply a lab, publication or person endorses CIPHER.</p>
    </Doc>
  );
}
