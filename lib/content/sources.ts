/**
 * THE LORE - single source of truth for every factual claim on the site.
 *
 * Copy rules (non-negotiable):
 *  - Quote people exactly, and only quotes with `verified: true` are rendered as quotes.
 *  - Every claim links a source. Never say RSA "is broken"; never say a lab "has" a result.
 *  - Frame the open question as a question.
 *
 * Status as of 2026-11-29 (checked by web search while building):
 *  - The sources support a PARTIAL Riemann result: Anthropic reported an unreleased Claude model raised the
 *    proven lower bound on the share of zeta zeros on the critical line from ~41.6% to 67.2%, with a Lean
 *    formal proof examined by mathematicians Levent Alpöge and Ralph Furman. No source found claims a proof of the
 *    full Riemann Hypothesis.
 *  - Aaronson: only a secondary summary was found relaying that labs have "started, gingerly and discreetly"
 *    testing models against cryptography (attributed to a post dated Oct 7, 2026). The exact wording is
 *    unverified against his own blog, so `verified: false` keeps the pull-quote hidden until checked.
 *
 * Before launch: open each URL, confirm wording/date, flip `verified`.
 */

export type Source = { id: string; title: string; publisher: string; url: string; date?: string; primary?: boolean };

export const SOURCES: Record<string, Source> = {
  anthropicZeta: { id: "anthropicZeta", title: "Riemann zeta: improving the critical-line bound", publisher: "Anthropic Research", url: "https://www.anthropic.com/research/riemann-zeta", primary: true },
  datacampZeta: { id: "datacampZeta", title: "Claude and the Riemann Hypothesis", publisher: "DataCamp", url: "https://www.datacamp.com/tutorial/claude-and-the-riemann-hypothesis" },
  rhWiki: { id: "rhWiki", title: "Riemann hypothesis", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Riemann_hypothesis" },
  leanZulip: { id: "leanZulip", title: "Lean community review of claimed RH formalizations (none valid)", publisher: "Lean Zulip archive", url: "https://leanprover-community.github.io/archive/stream/116395-maths/topic/Lean.20Formalization.20of.20the.20Riemann.20Hypothesis.20.E2.80.93.20Open.20for.20Test.html" },
  anthropicCrypto: { id: "anthropicCrypto", title: "Discovering cryptographic weaknesses", publisher: "Anthropic", url: "https://www.anthropic.com/news/discovering-cryptographic-weaknesses", primary: true },
  greenNotes: { id: "greenNotes", title: "Some notes about Anthropic's new results", publisher: "A Few Thoughts on Cryptographic Engineering (Matthew Green)", url: "https://blog.cryptographyengineering.com/2026/07/29/some-notes-about-anthropics-new-results/", date: "2026-07-29" },
  schneier: { id: "schneier", title: "Measuring LLMs' ability to perform cryptanalysis", publisher: "Schneier on Security", url: "https://schneier.com/blog/archives/2026/07/measuring-llms-ability-to-perform-cryptanalysis.html", date: "2026-07" },
  aaronsonBlog: { id: "aaronsonBlog", title: "Shtetl-Optimized", publisher: "Scott Aaronson's blog", url: "https://scottaaronson.blog/", primary: true },
  explainx: { id: "explainx", title: "AI labs probing a cryptography break: claimed vs verified", publisher: "ExplainX (secondary)", url: "https://explainx.ai/blog/ai-labs-probing-cryptography-break-aaronson-drake-buterin-claimed-vs-verified-2026" },
  rsaChallenge: { id: "rsaChallenge", title: "RSA Factoring Challenge (RSA-2048)", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/RSA_numbers#RSA-2048" },
};

export type Quote = { text: string; speaker: string; source: string; verified: boolean; context: string };

export const AARONSON_QUOTE: Quote = {
  text: "started, gingerly and discreetly",
  speaker: "Scott Aaronson (relaying unnamed sources)",
  source: "explainx",
  verified: false, // flip only after reading the original post on scottaaronson.blog
  context: "on AI companies testing whether their newest internal models can break cryptography",
};

export type LoreEntry = { date: string; title: string; body: string; status: "confirmed" | "reported" | "unconfirmed" | "open"; sources: string[] };

export const TIMELINE: LoreEntry[] = [
  { date: "1859", title: "Riemann's conjecture", body: "Bernhard Riemann conjectures that every non-trivial zero of the zeta function lies on the critical line Re(s) = 1/2. It remains unproven.", status: "open", sources: ["rhWiki", "leanZulip"] },
  { date: "2026", title: "A machine moves the bound", body: "Anthropic reports that an unreleased research version of Claude raised the proven lower bound on the fraction of zeta zeros on the critical line from about 41.6% to 67.2%, with a formal proof checked in Lean and examined by mathematicians Levent Alpöge and Ralph Furman. Anthropic says this line of attack is not expected to yield a proof of the full hypothesis.", status: "reported", sources: ["anthropicZeta", "datacampZeta"] },
  { date: "Mid-2026", title: "Cryptographic weaknesses, not production breaks", body: "Anthropic publishes work on AI-discovered cryptographic weaknesses and states that they do not currently affect any production systems. Cryptographers discuss what that does and doesn't mean.", status: "reported", sources: ["anthropicCrypto", "greenNotes", "schneier"] },
  { date: "Oct 2026", title: "The rumor", body: "A secondary write-up reports that Scott Aaronson relayed, from unnamed sources, that AI companies have begun quietly testing whether their newest internal models can break cryptography. No scheme, lab or model is named. No break has been announced.", status: "unconfirmed", sources: ["explainx", "aaronsonBlog"] },
  { date: "Now", title: "The test", body: "If the rumors are true, a vault locked by RSA-2048 should be the first thing to empty. So we built one, on-chain, where anyone's AI can try.", status: "open", sources: ["rsaChallenge"] },
];
