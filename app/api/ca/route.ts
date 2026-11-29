import { Redis } from "@upstash/redis";

export const dynamic = "force-dynamic";

/** Current token CA, read live from Upstash (set by `npm run ca`). No rebuild needed to show or hide it. */
export async function GET() {
  let ca = "";
  try {
    if (process.env.UPSTASH_REDIS_REST_URL) {
      const r = new Redis({ url: process.env.UPSTASH_REDIS_REST_URL!, token: process.env.UPSTASH_REDIS_REST_TOKEN! });
      ca = ((await r.get<string>("cipher:ca")) || "").trim();
    }
  } catch { /* fall through */ }
  return new Response(JSON.stringify({ ca }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
