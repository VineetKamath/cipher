import type { Metadata } from "next";
import { Doc } from "@/components/Doc";

export const metadata: Metadata = { title: "Terms", description: "Terms of use for opencipher.fun." };

export default function Terms() {
  return (
    <Doc kicker="Terms" title="Terms of Use">
      <div className="space-y-4 text-[15px] leading-relaxed max-w-prose">
        <p>By using opencipher.fun you agree to these terms. If you do not agree, do not use the site.</p>
        <p><b>Use.</b> The site displays public blockchain data and documentation for the CIPHER program. You may read it, link to it, and point software agents at the documented API within its rate limits.</p>
        <p><b>Prohibited.</b> Attacking, probing or overloading the site, its API or its providers; attempting to obtain unreleased hints or answers by any means other than solving the published puzzles; impersonating others; using the site where doing so is unlawful.</p>
        <p><b>No custody.</b> The site never holds your keys or funds. Transactions you sign are between you and the Solana network.</p>
        <p><b>No advice, no offer.</b> Nothing on the site is financial, investment, legal or tax advice, or an offer or solicitation to buy any asset. No returns or winnings are promised.</p>
        <p><b>Liability.</b> To the maximum extent permitted by law, the site is provided &ldquo;as is&rdquo; without warranties, and the operators are not liable for indirect or consequential losses.</p>
        <p><b>Changes.</b> We may update these terms; the version on this page applies.</p>
      </div>
    </Doc>
  );
}
