import katex from "katex";
import type { ReactNode } from "react";
import { SOURCES } from "@/lib/content/sources";
import manifest from "@/lib/assets-manifest.json";

export { Redact, RedactLine } from "./Redact";
export { Stamp } from "./Stamp";
export { InkDraw } from "./InkDraw";

/** Numbered section: "§1 The Proof" */
export function Section({ n, title, id, children, className = "" }: { n: number | string; title: string; id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`py-16 md:py-24 border-t rule ${className}`}>
      <div className="max-w-[1180px] mx-auto px-4 lg:px-10">
        <h2 className="font-display text-3xl md:text-5xl leading-tight mb-8">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

export function Sidenote({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <aside className="sidenote">
      {label && <span className="label block mb-1">{label}</span>}
      {children}
    </aside>
  );
}

/** Footnote marker: superscript number that opens the source (new tab). Renders nothing if source unknown. */
export function Fn({ id, n }: { id: string; n: number }) {
  const s = SOURCES[id];
  if (!s) return null;
  return (
    <sup className="data text-[.7em] ml-0.5">
      <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-red no-underline hover:underline" title={`${s.publisher} - ${s.title}`} aria-label={`Source ${n}: ${s.publisher}`}>
        [{n}]
      </a>
    </sup>
  );
}

export function Figure({ n, caption, children, className = "" }: { n: number | string; caption: ReactNode; children: ReactNode; className?: string }) {
  return (
    <figure className={`my-10 ${className}`}>
      <div className="border rule bg-paper-2/40 p-3 md:p-5">{children}</div>
      <figcaption className="mt-2 text-sm text-graphite">{caption}</figcaption>
    </figure>
  );
}

/** Server-rendered KaTeX. */
export function Eq({ tex, block = false }: { tex: string; block?: boolean }) {
  return <span className={block ? "block my-4 overflow-x-auto" : ""} dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { displayMode: block, throwOnError: false, output: "html" }) }} />;
}

export function DemoBadge({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return <span className="label !text-red border border-red px-1.5 py-0.5 ml-2 align-middle" title="Demo data on devnet - not real">DEMO · devnet</span>;
}

type Manifest = Record<string, { widths: number[]; w: number; h: number }>;
/** Engraved plate from /public/assets, pre-generated to WebP at build. Falls back to a labelled frame. */
export function Plate({ src, alt, sizes = "(min-width:1024px) 800px, 100vw", className = "", priority = false }: { src: string; alt: string; sizes?: string; className?: string; priority?: boolean }) {
  const m = (manifest as Manifest)[src];
  if (!m) {
    return (
      <div className={`flex items-center justify-center border border-dashed rule aspect-[4/3] ${className}`} role="img" aria-label={alt}>
        <span className="label">plate · {src}</span>
      </div>
    );
  }
  const srcSet = m.widths.map((w) => `/assets/_gen/${src}-${w}.webp ${w}w`).join(", ");
  return <img src={`/assets/_gen/${src}-${m.widths[m.widths.length - 1]}.webp`} srcSet={srcSet} sizes={sizes} width={m.w} height={m.h} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={`mix-blend-multiply ${className}`} />;
}

export function Rule() { return <hr className="border-t rule my-8" />; }

/** Any generated asset at a given display width (icons, sigils, stamps). Renders nothing if missing. */
export function Art({ src, alt = "", w, className = "", priority = false }: { src: string; alt?: string; w: number; className?: string; priority?: boolean }) {
  const m = (manifest as Manifest)[src];
  if (!m) return null;
  const pick = m.widths.find((x) => x >= w * 2) ?? m.widths[m.widths.length - 1];
  return <img src={`/assets/_gen/${src}-${pick}.webp`} width={w} height={Math.round((w * m.h) / m.w)} alt={alt} aria-hidden={alt ? undefined : true} loading={priority ? "eager" : "lazy"} decoding="async" className={className} />;
}

/** Deterministic agent sigil (1..16) for a wallet. */
export function Sigil({ wallet, w = 22, className = "" }: { wallet?: string | null; w?: number; className?: string }) {
  if (!wallet) return null;
  let h = 0; for (const c of wallet) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return <Art src={`agents/sigil_${String((h % 16) + 1).padStart(2, "0")}`} w={w} className={`inline-block align-middle ${className}`} />;
}
