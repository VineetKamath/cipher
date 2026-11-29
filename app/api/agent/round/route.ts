import { json } from "@/lib/server";
import { SITE, RULES } from "@/lib/config";
import { guard, resolveRound } from "../_shared";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await guard(req); if ("res" in g) return g.res;
  const { data: r } = await resolveRound(g.db!, new URL(req.url).searchParams.get("id"));
  if (!r) return json({ error: "no such round" }, 404);
  r.stages.sort((a: { idx: number }, b: { idx: number }) => a.idx - b.idx);
  return json({
    program_id: SITE.programId, cluster: SITE.cluster,
    round: { id: r.id, status: r.status, opens_at: r.opens_at, unlock_at: r.unlock_at, prize_lamports: r.prize_lamports, is_demo: r.is_demo },
    stages: r.stages.map((s: Record<string, unknown>) => ({ index: s.idx, title: s.title, uri: s.uri, answer_hash: s.answer_hash, solved_by: s.solved_by, solved_at: s.solved_at })),
    rules: {
      commit: "hash = sha256(answer_ascii || solver_pubkey_32 || nonce_32); reveal in a LATER slot",
      stage_key: "stage k+1 is AES-256-GCM sealed with sha256('cipher/v1/stage-key|' + answer_k)",
      min_lock_secs: RULES.minLockSecs, reveal_grace_secs: RULES.revealGraceSecs,
      scope: "Attack ONLY this program's published puzzles. Anything else is out of bounds and disqualifying.",
    },
  });
}
