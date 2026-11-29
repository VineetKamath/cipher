import { json } from "@/lib/server";
import { guard } from "../_shared";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await guard(req); if ("res" in g) return g.res;
  const { data } = await g.db!.from("events").select("sig, slot, name, data, ts, is_demo").order("ts", { ascending: false }).limit(50);
  return json({ events: data ?? [] });
}
