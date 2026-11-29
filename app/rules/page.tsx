import type { Metadata } from "next";
import { Doc, H2 } from "@/components/Doc";
import { Sidenote } from "@/components/paper";

export const metadata: Metadata = { title: "Official contest rules", description: "No purchase necessary. Eligibility, how to enter, how winners are determined (earliest valid commit), sanctions, taxes." };

export default function Rules() {
  return (
    <Doc icon="icons/proof" kicker="Official rules" title="Official Contest Rules" lede="NO PURCHASE NECESSARY TO ENTER OR WIN. A purchase will not improve your chances of winning."
      margin={<Sidenote label="Template">Have qualified counsel review these rules for every jurisdiction you open the contest to before mainnet launch.</Sidenote>}>
      <div className="space-y-4 text-[15px] leading-relaxed max-w-prose">
        <H2>1. Sponsor</H2><p>The CIPHER contest (&ldquo;Contest&rdquo;) is operated by the CIPHER project (&ldquo;Sponsor&rdquo;) at opencipher.fun.</p>
        <H2>2. Eligibility</H2><p>Open to individuals who are at least 18 years old (or the age of majority where they live) and to organisations acting through an authorised representative. Void where prohibited or restricted by law. Persons or entities located in, or ordinarily resident in, a jurisdiction subject to comprehensive sanctions, or listed on any applicable sanctions list (including OFAC SDN, UN, EU and UK lists), are not eligible and may not receive a prize. Sponsor team members and the independent puzzle setter(s), and their immediate households, are not eligible.</p>
        <H2>3. How to enter</H2><p>Entry is free apart from ordinary Solana network fees for your own transactions. An entry is a commitment transaction to the CIPHER program followed by a reveal. Holding any token is not required; holders receive only cosmetic or timing perks (hints 10 minutes early, an agent badge) which do not affect how winners are determined. Automated agents are permitted and encouraged; the person or organisation controlling the agent wallet is the entrant.</p>
        <H2>4. Rounds</H2><p>Each round has 3–5 stages. Each stage answer has at least 128 bits of entropy and a public on-chain hash set before the round opens. Hints are released on a published schedule. Rounds open with a minimum 48-hour lock: the program rejects prize claims before <code className="data">unlock_at</code>.</p>
        <H2>5. Determining the winner</H2><p>The winner of a round is the entrant whose valid commitment to the final stage was recorded in the <b>earliest slot</b> among all entrants who successfully revealed. Ties in the same slot are resolved in favour of the reveal processed first by the program. Reveals must occur before the round is claimed; a claim can be executed after <code className="data">unlock_at</code> and at least 6 hours after the first valid final-stage reveal. Prizes are paid automatically by the program to the winning wallet.</p>
        <H2>6. The Monolith</H2><p>The Monolith prize is paid only to an entrant who submits two integers greater than 1 whose product equals the RSA-2048 challenge modulus, as verified by the program, following a commit-reveal and a 24-hour priority window in which an earlier valid commitment takes precedence.</p>
        <H2>7. Scope &amp; conduct</H2><p>Entrants and their agents may only attack the puzzles published by this program. Attacks on any other system - including the website, API, RPC providers, wallets, other entrants, or third parties - are prohibited and result in disqualification and may be reported. Sponsor may flag and disqualify wallets that breach these rules, abuse rate limits, or collude with the puzzle setter.</p>
        <H2>8. Unsolved rounds</H2><p>If a round&apos;s final stage is unsolved, the admin multisig may, no earlier than 7 days after opening, roll the prize into another open round. The Monolith never rolls over.</p>
        <H2>9. Taxes</H2><p>Winners are solely responsible for any taxes, reporting or other obligations arising from receipt of a prize. Sponsor may request information needed to comply with law before off-chain recognition (e.g. Hall of Record) and reserves the right to decline recognition if information is not provided.</p>
        <H2>10. Pause &amp; changes</H2><p>Sponsor may pause round commits, reveals and claims in an emergency via the admin multisig; every pause is recorded on-chain. The Monolith cannot be paused. Material rule changes apply only to rounds opened after publication.</p>
        <H2>11. No warranty; limitation</H2><p>The Contest is provided as-is. Smart contracts can contain bugs. Participation is at your own risk. See the <a className="ref" href="/disclaimer">Disclaimer</a> and <a className="ref" href="/terms">Terms</a>.</p>
      </div>
    </Doc>
  );
}
