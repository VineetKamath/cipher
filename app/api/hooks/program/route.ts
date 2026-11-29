import { timingSafeEqual } from "node:crypto";
import { parseEvents } from "@/sdk/ts";
import { supaAdmin } from "@/lib/supabase";
import { programId, json, limit } from "@/lib/server";

/**
 * Indexer: Helius RAW webhook → decode Anchor events → Postgres → Supabase Realtime.
 * Configure in Helius: webhook type "raw", account = program id, authHeader = HELIUS_WEBHOOK_SECRET.
 */
type RawTx = { slot: number; blockTime?: number; meta?: { err: unknown; logMessages?: string[] }; transaction: { signatures: string[] } };

const iso = (s: unknown) => new Date(Number(s) * 1000).toISOString();

export async function POST(req: Request) {
  const secret = process.env.HELIUS_WEBHOOK_SECRET || "";
  const got = req.headers.get("authorization") || "";
  if (!secret || got.length !== secret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(secret))) return json({ error: "unauthorized" }, 401);
  if (!(await limit("hook", "helius"))) return json({ error: "rate" }, 429);

  const body = (await req.json()) as RawTx[];
  const db = supaAdmin();
  let n = 0;
  for (const tx of Array.isArray(body) ? body : []) {
    if (tx.meta?.err) continue; // failed txs emit nothing we trust
    const sig = tx.transaction.signatures[0];
    const events = parseEvents(tx.meta?.logMessages ?? [], programId());
    for (const [i, ev] of events.entries()) {
      const d = ev.data as Record<string, any>;
      const ts = d.ts != null ? iso(d.ts) : tx.blockTime ? iso(tx.blockTime) : new Date().toISOString();
      const { error } = await db.from("events").upsert({ sig, ix: i, slot: tx.slot, name: ev.name, data: JSON.parse(JSON.stringify(d, (_, v) => (typeof v === "bigint" ? v.toString() : v))), ts }, { onConflict: "sig,ix,name", ignoreDuplicates: true });
      if (error) console.error("[hook] events", error.message);
      n++;
      switch (ev.name) {
        case "RoundOpened":
          await db.from("rounds").upsert({ id: Number(d.id), pubkey: d.round, status: "open", opens_at: iso(d.opens_at), unlock_at: iso(d.unlock_at) }, { onConflict: "id" });
          break;
        case "Committed":
          await db.from("commitments").upsert({ sig, target: d.target, round_id: d.round_id === 18446744073709551615n ? null : Number(d.round_id), stage: d.stage, solver: d.solver, slot: Number(d.slot), ts });
          break;
        case "StageSolved":
          await db.from("commitments").update({ revealed: true }).eq("solver", d.solver).eq("round_id", Number(d.round_id)).eq("stage", d.stage).eq("slot", Number(d.commit_slot));
          if (d.leader) await db.from("stages").update({ solved_by: d.solver, solved_slot: Number(d.commit_slot), solved_at: ts }).eq("round_id", Number(d.round_id)).eq("idx", d.stage);
          if (d.is_final && d.leader) await db.from("rounds").update({ status: "cracked", cracked_at: ts, winner: d.solver }).eq("id", Number(d.round_id));
          break;
        case "RoundClaimed":
          await db.from("rounds").update({ status: "claimed", claimed_at: ts, claim_sig: sig, winner: d.winner, prize_lamports: Number(d.amount) }).eq("id", Number(d.round_id));
          await db.from("treasury_flows").insert({ kind: "payout", amount_lamports: Number(d.amount), target: d.round, sig, ts });
          break;
        case "Funded":
          await db.from("treasury_flows").insert({ kind: d.target === (await monolithKey()) ? "fund_monolith" : "fund_round", amount_lamports: Number(d.amount), target: d.target, sig, ts });
          break;
        case "RolledOver":
          await db.from("rounds").update({ status: "rolled" }).eq("pubkey", d.from);
          await db.from("treasury_flows").insert({ kind: "rollover", amount_lamports: Number(d.amount), target: d.to, sig, ts });
          break;
        case "MonolithOpening":
          if (d.leader) await db.from("monolith_state").update({ status: "opening", solver: d.solver, p_hex: d.p, q_hex: d.q, payable_at: iso(d.payable_at), updated_at: ts }).eq("id", 1);
          break;
        case "MonolithPaid":
          await db.from("monolith_state").update({ status: "paid", updated_at: ts }).eq("id", 1);
          await db.from("treasury_flows").insert({ kind: "monolith_payout", amount_lamports: Number(d.amount), target: d.solver, sig, ts });
          break;
        case "PauseSet":
          await db.from("admin_log").insert({ actor: d.by, action: d.paused ? "pause" : "unpause", payload: { sig }, ts });
          break;
      }
    }
  }
  return json({ ok: true, events: n });
}

let mono: string | null = null;
async function monolithKey() {
  if (!mono) { const { pda } = await import("@/sdk/ts"); mono = pda(programId()).monolith().toBase58(); }
  return mono;
}
