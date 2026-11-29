import { z } from "zod";
import { supaAdmin } from "@/lib/supabase";
import { isAdmin, json, programId } from "@/lib/server";
import { ix } from "@/sdk/ts";
import { PublicKey } from "@solana/web3.js";
import bs58 from "bs58";

export const dynamic = "force-dynamic";

/**
 * Off-chain admin actions (every call logged to admin_log). On-chain actions (open_round, pause) are NOT
 * executed here - this returns the instruction for the admin multisig to sign. The server holds no keys.
 */
const A = z.discriminatedUnion("action", [
  z.object({ action: z.literal("schedule_hint"), round_id: z.number(), stage: z.number(), text: z.string().min(3).max(600), release_at: z.string() }),
  z.object({ action: z.literal("flag_agent"), wallet: z.string(), flagged: z.boolean(), reason: z.string().max(300).optional() }),
  z.object({ action: z.literal("set_writeup"), round_id: z.number(), url: z.string().url() }),
  z.object({ action: z.literal("archive_round"), round_id: z.number() }),
  z.object({ action: z.literal("build_pause_ix"), paused: z.boolean() }),
  z.object({ action: z.literal("log"), limit: z.number().max(200).default(50) }),
]);

export async function POST(req: Request) {
  if (!isAdmin(req)) return json({ error: "unauthorized" }, 401);
  const p = A.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: p.error.flatten() }, 400);
  const db = supaAdmin(); const a = p.data;
  const actor = req.headers.get("x-admin-name") || "admin";
  const log = (payload: unknown) => db.from("admin_log").insert({ actor, action: a.action, payload });

  switch (a.action) {
    case "schedule_hint": {
      const r = await db.from("hints").insert({ round_id: a.round_id, stage: a.stage, text: a.text, release_at: a.release_at, created_by: actor });
      await log({ round_id: a.round_id, stage: a.stage, release_at: a.release_at });
      return json({ ok: !r.error, error: r.error?.message });
    }
    case "flag_agent": {
      const r = await db.from("agents").upsert({ wallet: a.wallet, flagged: a.flagged, flag_reason: a.reason ?? null });
      await log(a);
      return json({ ok: !r.error });
    }
    case "set_writeup": {
      await db.from("rounds").update({ writeup_url: a.url }).eq("id", a.round_id); await log(a); return json({ ok: true });
    }
    case "archive_round": {
      await db.from("rounds").update({ status: "archived" }).eq("id", a.round_id).in("status", ["claimed", "rolled"]); await log(a); return json({ ok: true });
    }
    case "build_pause_ix": {
      const admin = new PublicKey(process.env.ADMIN_MULTISIG || PublicKey.default);
      const i = ix(programId()).setPaused(admin, a.paused);
      await log({ paused: a.paused, note: "instruction built for multisig; on-chain PauseSet event is the real record" });
      return json({ programId: i.programId.toBase58(), keys: i.keys.map((k) => ({ ...k, pubkey: k.pubkey.toBase58() })), data_base58: bs58.encode(i.data) });
    }
    case "log": {
      const { data } = await db.from("admin_log").select("*").order("ts", { ascending: false }).limit(a.limit); return json({ log: data });
    }
  }
}
