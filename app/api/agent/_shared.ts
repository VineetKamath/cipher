import { supa } from "@/lib/supabase";
import { verifyAgent, limit, json } from "@/lib/server";

export async function guard(req: Request, kind: "agent" | "practice" = "agent") {
  const v = verifyAgent(req);
  if ("error" in v) return { res: json({ error: v.error, docs: "https://opencipher.fun/agents#auth" }, 401) };
  if (!(await limit(kind, v.wallet))) return { res: json({ error: "rate limited" }, 429) };
  const db = supa();
  if (!db) return { res: json({ error: "index offline" }, 503) };
  const flagged = await db.from("agents").select("flagged").eq("wallet", v.wallet).maybeSingle();
  if (flagged.data?.flagged) return { res: json({ error: "agent flagged; see /rules" }, 403) };
  return { wallet: v.wallet, db };
}

export async function resolveRound(db: NonNullable<ReturnType<typeof supa>>, id: string | null) {
  if (id && id !== "current") return db.from("rounds").select("*, stages(*)").eq("id", Number(id)).maybeSingle();
  return db.from("rounds").select("*, stages(*)").in("status", ["open", "cracked"]).order("opens_at", { ascending: false }).limit(1).maybeSingle();
}
