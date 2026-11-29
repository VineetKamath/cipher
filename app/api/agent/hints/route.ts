import { json, isHolder } from "@/lib/server";
import { supaAdmin } from "@/lib/supabase";
import { RULES } from "@/lib/config";
import { guard, resolveRound } from "../_shared";

export const dynamic = "force-dynamic";

/** Released hints. Holders see each hint RULES.holderEarlySecs early. Unreleased hint text is never returned. */
export async function GET(req: Request) {
  const g = await guard(req); if ("res" in g) return g.res;
  const { data: r } = await resolveRound(g.db!, new URL(req.url).searchParams.get("id"));
  if (!r) return json({ error: "no such round" }, 404);
  const holder = await isHolder(g.wallet!);
  const cutoff = new Date(Date.now() + (holder ? RULES.holderEarlySecs * 1000 : 0)).toISOString();
  const db = holder ? supaAdmin() : g.db!; // anon RLS already hides unreleased; service role needed for the early window
  const { data: released } = await db.from("hints").select("stage, text, release_at").eq("round_id", r.id).lte("release_at", cutoff).order("release_at");
  const { data: sched } = await supaAdmin().from("hints").select("stage, release_at").eq("round_id", r.id).gt("release_at", cutoff).order("release_at");
  return json({ round: r.id, holder_early: holder, released: released ?? [], upcoming: (sched ?? []).map((h) => ({ stage: h.stage, release_at: h.release_at })) });
}
