"use client";
import { useEffect, useState } from "react";
import { supa } from "@/lib/supabase";
import { useLive, useNow } from "@/components/providers/Live";
import { hms } from "@/lib/format";
import { RULES } from "@/lib/config";

type Hint = { stage: number; text: string; release_at: string };

/** Released hints (RLS returns only release_at <= now) + the public schedule (every 12h from open). */
export function HintSchedule({ roundId }: { roundId?: number }) {
  const { stats } = useLive(); const now = useNow();
  const id = roundId ?? stats?.round?.id; const opens = stats?.round && (!roundId || stats.round.id === roundId) ? Date.parse(stats.round.opens_at) : null;
  const [hints, setHints] = useState<Hint[]>([]);
  useEffect(() => {
    const db = supa(); if (!db || !id) return;
    db.from("hints").select("stage, text, release_at").eq("round_id", id).order("release_at").then(({ data }) => setHints((data as Hint[]) ?? []));
  }, [id, Math.floor(now / 60000)]); // re-poll each minute
  const next = opens ? Array.from({ length: 10 }, (_, k) => opens + (k + 1) * RULES.hintEverySecs * 1000).find((t) => t > now) : null;
  return (
    <div>
      {hints.length === 0 ? <p className="text-graphite">No hints released yet.</p> : (
        <ol className="space-y-3">{hints.map((h, i) => (
          <li key={i} className="border-l-2 border-red pl-4"><p className="label">stage {h.stage + 1} · {new Date(h.release_at).toUTCString()}</p><p className="font-display text-lg">{h.text}</p></li>
        ))}</ol>
      )}
      <p className="data text-sm mt-4">{next ? <>Next hint in <b className="text-red">{hms((next - now) / 1000)}</b> · holders see it 10 min early</> : "-"}</p>
    </div>
  );
}
