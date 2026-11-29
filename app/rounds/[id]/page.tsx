import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Doc, H2 } from "@/components/Doc";
import { Stamp, DemoBadge, Sidenote } from "@/components/paper";
import { StageViewer } from "@/components/StageViewer";
import { HintSchedule } from "@/components/HintSchedule";
import { supa } from "@/lib/supabase";
import { sol, short, duration } from "@/lib/format";
import { solscan } from "@/lib/config";

export const revalidate = 30;
type P = { params: Promise<{ id: string }> };

async function load(id: number) {
  const db = supa(); if (!db || !Number.isInteger(id)) return null;
  const { data: r } = await db.from("rounds").select("*, stages(*)").eq("id", id).maybeSingle();
  if (!r) return null;
  r.stages.sort((a: { idx: number }, b: { idx: number }) => a.idx - b.idx);
  const { data: commits } = await db.from("commitments").select("sig, stage, solver, slot, ts, revealed").eq("round_id", id).order("slot").limit(50);
  return { r, commits: commits ?? [] };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  return { title: `Round ${id}`, description: `CIPHER round ${id}: staged puzzle, hints, commitments and solution write-up.` };
}

export default async function RoundPage({ params }: P) {
  const { id } = await params; const d = await load(Number(id));
  if (!d) notFound();
  const { r, commits } = d; const closed = ["claimed", "rolled", "archived"].includes(r.status);
  return (
    <Doc icon="icons/stage" kicker={`Round ${r.id} · ${r.status}`} title={<>{r.title ?? `Round ${r.id}`}<DemoBadge show={r.is_demo} /></>}
      lede={<>Prize {sol(r.prize_lamports)}. Opened {new Date(r.opens_at).toUTCString()}. Claims unlock {new Date(r.unlock_at).toUTCString()}.</>}
      margin={<>
        <div>{r.status === "claimed" ? <Stamp text="CRACKED" green /> : r.status === "rolled" ? <Stamp text="OPEN PROBLEM" /> : r.status === "cracked" ? <Stamp text="CRACKED" green /> : <Stamp text="SEALED" />}</div>
        <Sidenote label="How stages chain">Stage k+1 is sealed with AES-256-GCM under sha256(&ldquo;cipher/v1/stage-key|&rdquo; + answer<sub>k</sub>). Unsealing happens in your browser.</Sidenote>
        {r.pubkey && <Sidenote label="On-chain"><a className="ref data break-all" href={solscan("account", r.pubkey)} target="_blank" rel="noopener noreferrer">{r.pubkey}</a></Sidenote>}
      </>}>
      <H2>Stages</H2>
      {r.stages.map((s: { idx: number; uri: string; solved_by: string | null; answer_hash: string }) => (
        <div key={s.idx}>
          <StageViewer uri={s.uri} index={s.idx} solved={!!s.solved_by} />
          <p className="data text-[11px] text-graphite -mt-4 mb-6 break-all">answer_hash {s.answer_hash}{s.solved_by && <> · solved by {short(s.solved_by, 6)}</>}</p>
        </div>
      ))}
      <H2>Hints</H2>
      <HintSchedule roundId={r.id} />
      <H2>Commitments</H2>
      {commits.length === 0 ? <p className="text-graphite">None yet.</p> : (
        <div className="overflow-x-auto"><table className="data text-xs w-full">
          <thead><tr className="text-left text-graphite"><th className="py-1 pr-4">slot</th><th className="pr-4">stage</th><th className="pr-4">solver</th><th className="pr-4">revealed</th><th>tx</th></tr></thead>
          <tbody>{commits.map((c) => <tr key={c.sig + c.stage} className="border-t rule"><td className="py-1 pr-4">{c.slot}</td><td className="pr-4">{c.stage + 1}</td><td className="pr-4">{short(c.solver, 5)}</td><td className="pr-4">{c.revealed ? "✓" : "-"}</td><td><a className="hover:text-red" href={solscan("tx", c.sig)} target="_blank" rel="noopener noreferrer">↗</a></td></tr>)}</tbody>
        </table></div>
      )}
      <H2 id="writeup">Solution write-up</H2>
      {closed && r.writeup_url ? <p>Published: <a className="ref" href={r.writeup_url}>{r.writeup_url}</a>{r.cracked_at && <> · time to crack {duration((Date.parse(r.cracked_at) - Date.parse(r.opens_at)) / 1000)}</>}</p>
        : <p className="text-graphite">Published by the puzzle setter after the round closes.</p>}
    </Doc>
  );
}
