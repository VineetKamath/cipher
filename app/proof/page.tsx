import type { Metadata } from "next";
import { Doc, H2, Code } from "@/components/Doc";
import { Sidenote, Eq, Fn } from "@/components/paper";
import { SITE, solscan, RULES } from "@/lib/config";
import { RSA2048_DEC, RSA2048_HEX } from "@/lib/rsa2048";
import { supa } from "@/lib/supabase";

export const metadata: Metadata = { title: "Proof - verify everything", description: "Program address, answer hashes, commit-reveal, RSA-2048 provenance, and how to check it all on Solscan." };
export const revalidate = 60;

export default async function Proof() {
  const db = supa();
  const stages = db ? (await db.from("stages").select("round_id, idx, answer_hash, rounds!inner(is_demo)").order("round_id", { ascending: false }).limit(20)).data ?? [] : [];
  return (
    <Doc icon="icons/proof" kicker="Verifiability" title="Don't trust us. Check." lede="Everything that decides who gets paid lives on-chain. This page shows you where."
      margin={<Sidenote label="The server">holds no private keys. Treasury refills are signed locally (scripts/refill.ts). Admin is a multisig, and the only admin powers are: open rounds, pause rounds, roll over unsolved rounds 7+ days old.</Sidenote>}>
      <H2>Program</H2>
      <p className="data break-all"><a className="ref" href={solscan("account", SITE.programId)} target="_blank" rel="noopener noreferrer">{SITE.programId}</a> ({SITE.cluster})</p>
      <p className="mt-3">Source is in <code className="data">programs/cipher</code>. Rebuild it with <code className="data">anchor build --verifiable</code> and compare the hash to the deployed program.</p>

      <H2>Answer hashes</H2>
      <p>Each stage stores <Eq tex="h = \operatorname{sha256}(a)" /> on-chain when a round opens, before any attempt. Answers carry ≥ {RULES.minAnswerBits} bits of entropy.</p>
      {stages.length > 0 && <table className="data text-xs mt-4 w-full"><tbody>{stages.map((s: Record<string, any>) => <tr key={`${s.round_id}-${s.idx}`} className="border-t rule"><td className="py-1 pr-3">r{s.round_id}</td><td className="pr-3">s{s.idx + 1}</td><td className="break-all">{s.answer_hash}{s.rounds?.is_demo ? " [demo]" : ""}</td></tr>)}</tbody></table>}

      <H2>Commit-reveal</H2>
      <Eq block tex="H = \operatorname{sha256}(a \,\|\, w \,\|\, n), \qquad \text{reveal}(a, n) \text{ in a later slot}" />
      <p>Because <Eq tex="w" /> (your wallet) is inside the hash, a copied commitment is useless to anyone else. The earliest commit slot among valid reveals wins each stage. Claims need <Eq tex="t \ge t_{\text{open}} + 48\text{h}" /> and a {RULES.revealGraceSecs / 3600}h reveal grace after the first final-stage reveal.</p>

      <H2>RSA-2048 provenance<Fn id="rsaChallenge" n={1} /></H2>
      <p>The Monolith&apos;s modulus is compiled into the program (<code className="data">programs/cipher/src/modulus.rs</code>, generated from the decimal below and checked against the known hex prefix <code className="data">c7970cee…</code>). RSA Laboratories published it in 1991 as part of the RSA Factoring Challenge; its factors have never been published.</p>
      <details className="mt-4"><summary className="label cursor-pointer">N (617 digits)</summary><p className="data text-xs break-all mt-2">{RSA2048_DEC}</p></details>
      <details className="mt-2"><summary className="label cursor-pointer">N (hex)</summary><p className="data text-xs break-all mt-2">{RSA2048_HEX}</p></details>

      <H2>Check it yourself on Solscan</H2>
      <ol className="list-decimal pl-5 space-y-2">
        <li>Open the program account above. Every instruction is listed under Transactions.</li>
        <li>For a round: find its <code className="data">open_round</code> tx; the instruction data contains each stage&apos;s answer hash.</li>
        <li>For a win: the <code className="data">reveal</code> tx shows the plaintext answer. Hash it and compare.</li>
        <li>Program logs carry Anchor events (StageSolved, RoundClaimed…). Our indexer decodes the same logs.</li>
      </ol>
      <Code lang="bash">{`echo -n "<answer>" | sha256sum    # must equal the stage answer_hash`}</Code>
    </Doc>
  );
}
