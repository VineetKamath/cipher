import type { ReactNode } from "react";

/** Long-form "paper" page shell. */
export function Doc({ kicker, title, lede, children, margin }: { kicker: string; title: ReactNode; lede?: ReactNode; children: ReactNode; margin?: ReactNode }) {
  return (
    <article className="paper-grid py-12 md:py-20">
      <div className="paper-main">
        <p className="label">{kicker}</p>
        <h1 className="font-display text-4xl md:text-6xl leading-tight mt-3">{title}</h1>
        {lede && <p className="prose-paper text-graphite mt-5 max-w-prose">{lede}</p>}
        <div className="mt-10 doc-body">{children}</div>
      </div>
      {margin && <div className="paper-margin mt-10 lg:mt-28 space-y-6">{margin}</div>}
    </article>
  );
}

export function H2({ children, id }: { children: ReactNode; id?: string }) {
  return <h2 id={id} className="font-display text-2xl md:text-3xl mt-14 mb-4 scroll-mt-20">{children}</h2>;
}

export function Code({ children, lang }: { children: string; lang?: string }) {
  return (
    <pre className="data text-[12.5px] leading-relaxed bg-ink text-paper p-4 overflow-x-auto my-5" data-lang={lang}><code>{children.trim()}</code></pre>
  );
}
