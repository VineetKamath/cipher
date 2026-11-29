import { supa } from "@/lib/supabase";
import { conn, P, json } from "@/lib/server";

export const revalidate = 10;

/** Live numbers for the abstract box, figures and pot. Anything unavailable is null → rendered "-". */
export async function GET() {
  const db = supa();
  const out: Record<string, unknown> = { monolith_lamports: null, round: null, agents_now: null, attempts_today: null, series: [], monolith: null, flows: [], demo: false, unsolved_since: "1991-03-18" };
  try {
    out.monolith_lamports = await conn().getBalance(P().monolithVault());
  } catch { /* RPC unavailable */ }
  if (!db) return json(out);
  const [stats, round, series, mono, flows] = await Promise.all([
    db.from("live_stats").select("*").maybeSingle(),
    db.from("rounds").select("*, stages(*)").in("status", ["open", "cracked"]).order("opens_at", { ascending: false }).limit(1).maybeSingle(),
    db.rpc("attempts_per_minute", { minutes: 60 }),
    db.from("monolith_state").select("*").maybeSingle(),
    db.from("treasury_flows").select("kind, amount_lamports, is_demo"),
  ]);
  if (stats.data) { out.agents_now = stats.data.agents_now; out.attempts_today = stats.data.attempts_today; out.demo = !!stats.data.has_demo; }
  if (round.data) {
    const r = round.data;
    r.stages?.sort((a: { idx: number }, b: { idx: number }) => a.idx - b.idx);
    out.round = r; out.demo = out.demo || r.is_demo;
    // prefer live on-chain prize balance for real rounds
    if (!r.is_demo && r.pubkey) try { r.prize_lamports = await conn().getBalance(P().vault(new (await import("@solana/web3.js")).PublicKey(r.pubkey))); } catch {}
  }
  out.series = series.data ?? [];
  out.monolith = mono.data;
  if (flows.data) {
    const agg: Record<string, number> = {}; let demo = false;
    for (const f of flows.data) { agg[f.kind] = (agg[f.kind] ?? 0) + Number(f.amount_lamports); demo ||= f.is_demo; }
    out.flows = agg; out.flows_demo = demo;
  }
  return json(out);
}
