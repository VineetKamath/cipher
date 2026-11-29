import type { Metadata } from "next";
import { Doc, H2 } from "@/components/Doc";
import { PotDiagram } from "@/components/home/live";
import { Sidenote, DemoBadge } from "@/components/paper";
import { supa } from "@/lib/supabase";
import { sol, short } from "@/lib/format";
import { solscan, SITE } from "@/lib/config";

export const metadata: Metadata = { title: "Treasury", description: "Where creator fees go: treasury → round vaults and the Monolith. Every transfer indexed from chain." };
export const revalidate = 60;

export default async function Treasury() {
  const db = supa();
  const flows = db ? (await db.from("treasury_flows").select("*").order("ts", { ascending: false }).limit(50)).data ?? [] : [];
  return (
    <Doc icon="icons/treasury" kicker="The Pot" title="Treasury" lede="A share of creator fees funds the rounds and grows the Monolith. Every lamport moves by an on-chain transfer you can look up."
      margin={<Sidenote label="Refills">are signed on an operator&apos;s own machine with <code className="data">scripts/refill.ts</code>. The web server never holds a private key.</Sidenote>}>
      {SITE.treasury && (
        <div className="border border-ink p-5 mb-10">
          <p className="label">Rewards wallet (public address)</p>
          <a className="data text-lg break-all hover:text-red" href={solscan("account", SITE.treasury)} target="_blank" rel="noopener noreferrer">{SITE.treasury}</a>
          <p className="text-sm text-graphite mt-2">Creator fees land here. Prizes move from this wallet into the program&apos;s vaults with scripts/refill.ts, signed on an operator&apos;s own machine.</p>
        </div>
      )}
      <PotDiagram />
      <H2>Ledger</H2>
      {flows.length === 0 ? <p className="text-graphite">-</p> : (
        <div className="overflow-x-auto"><table className="data text-xs w-full">
          <thead><tr className="text-left text-graphite"><th className="py-1 pr-4">when (UTC)</th><th className="pr-4">kind</th><th className="pr-4">amount</th><th className="pr-4">target</th><th>tx</th></tr></thead>
          <tbody>{flows.map((f) => <tr key={f.id} className="border-t rule"><td className="py-1 pr-4">{new Date(f.ts).toISOString().slice(0, 16).replace("T", " ")}</td><td className="pr-4">{f.kind}{f.is_demo && <DemoBadge />}</td><td className="pr-4">{sol(f.amount_lamports)}</td><td className="pr-4">{short(f.target, 6)}</td><td>{f.sig ? <a className="hover:text-red" href={solscan("tx", f.sig)} target="_blank" rel="noopener noreferrer">↗</a> : "-"}</td></tr>)}</tbody>
        </table></div>
      )}
    </Doc>
  );
}
