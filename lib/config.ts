export const SITE = {
  name: "CIPHER",
  domain: "opencipher.fun",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://opencipher.fun",
  tagline: "The math moved. Can your AI move the money?",
  cluster: (process.env.NEXT_PUBLIC_CLUSTER || "devnet") as "devnet" | "mainnet-beta",
  programId: process.env.NEXT_PUBLIC_PROGRAM_ID || "Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS",
  mint: process.env.NEXT_PUBLIC_CIPHER_MINT || "",
  /** Public address of the rewards/treasury wallet (never a key). Empty = not shown. */
  treasury: process.env.NEXT_PUBLIC_TREASURY_WALLET || "",
  /** Set "true" only after the Anchor program is deployed on this cluster; until then vault numbers show "-". */
  programLive: process.env.NEXT_PUBLIC_PROGRAM_LIVE === "true",
};

export const RULES = {
  minLockSecs: 48 * 3600,
  revealGraceSecs: 6 * 3600,
  monolithDelaySecs: 24 * 3600,
  hintEverySecs: 12 * 3600,
  holderEarlySecs: 10 * 60,
  minAnswerBits: 128,
};

export const solscan = (kind: "account" | "tx", id: string) =>
  `https://solscan.io/${kind}/${id}${SITE.cluster === "devnet" ? "?cluster=devnet" : ""}`;
