import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let browser: SupabaseClient | null = null;
/** Public (anon, RLS-read-only) client. Returns null when not configured, so UI shows "—". */
export function supa(): SupabaseClient | null {
  if (!url || !anon) return null;
  if (typeof window === "undefined") return createClient(url, anon, { auth: { persistSession: false } });
  return (browser ??= createClient(url, anon, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 10 } } }));
}

/** Service-role client: server routes only (indexer, admin). */
export function supaAdmin(): SupabaseClient {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase service role not configured");
  return createClient(url, key, { auth: { persistSession: false } });
}
