import { createHash } from "node:crypto";
import { z } from "zod";
import { json } from "@/lib/server";
import { guard } from "../_shared";

export const dynamic = "force-dynamic";
const Body = z.object({ round_id: z.number().int(), stage: z.number().int().min(0).max(4), answer: z.string().min(1).max(128) });

/** Practice check - ARCHIVED rounds only. Never an oracle for live answers. */
export async function POST(req: Request) {
  const g = await guard(req, "practice"); if ("res" in g) return g.res;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: "body: {round_id, stage, answer}" }, 400);
  const { data: r } = await g.db!.from("rounds").select("status, stages(idx, answer_hash)").eq("id", b.data.round_id).maybeSingle();
  if (!r) return json({ error: "no such round" }, 404);
  if (!["claimed", "rolled", "archived"].includes(r.status)) return json({ error: "practice checks are only available for archived rounds" }, 403);
  const st = (r.stages as { idx: number; answer_hash: string }[]).find((s) => s.idx === b.data.stage);
  if (!st) return json({ error: "no such stage" }, 404);
  return json({ correct: createHash("sha256").update(b.data.answer).digest("hex") === st.answer_hash });
}
