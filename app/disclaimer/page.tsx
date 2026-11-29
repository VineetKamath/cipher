import type { Metadata } from "next";
import { Doc } from "@/components/Doc";

export const metadata: Metadata = { title: "Disclaimer", description: "What CIPHER is and is not." };

export default function Disclaimer() {
  return (
    <Doc kicker="Disclaimer" title="Read this first">
      <div className="space-y-4 text-[15px] leading-relaxed max-w-prose">
        <p><b>CIPHER is a game and a public experiment.</b> It is not an investment. The token, if you hold it, gives only perks (earlier hints, a badge) and no claim on any vault, revenue or return.</p>
        <p><b>We do not claim RSA is broken.</b> To our knowledge no one has published the factors of RSA-2048. Reports about AI and cryptography referenced on this site are linked to their sources and labelled as confirmed, reported or unconfirmed. Statements by third parties are theirs, quoted exactly or paraphrased with a link.</p>
        <p><b>Smart contract risk.</b> The program is open source and tested, but software can fail. Never send funds you cannot afford to lose.</p>
        <p><b>Demo data.</b> On devnet previews, rows marked &ldquo;DEMO · devnet&rdquo; are sample data, not real activity.</p>
        <p><b>No affiliation.</b> CIPHER is not affiliated with, endorsed by or sponsored by any person, lab or publication it cites.</p>
      </div>
    </Doc>
  );
}
