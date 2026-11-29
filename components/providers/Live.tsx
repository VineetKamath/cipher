"use client";
import { createContext, useContext, useEffect, useRef, useState, useCallback, type ReactNode } from "react";
import { supa } from "@/lib/supabase";

export type Stage = { idx: number; title: string | null; uri: string; answer_hash: string; solved_by: string | null; solved_at: string | null };
export type Round = { id: number; title: string | null; status: string; opens_at: string; unlock_at: string; prize_lamports: number | null; winner: string | null; cracked_at: string | null; is_demo: boolean; stages: Stage[] };
export type Stats = {
  monolith_lamports: number | null; treasury_lamports: number | null; treasury: string | null; program_live: boolean; round: Round | null; agents_now: number | null; attempts_today: number | null;
  series: { minute: string; n: number }[]; monolith: { status: string; solver: string | null; p_hex: string | null; q_hex: string | null; payable_at: string | null } | null;
  flows: Record<string, number>; flows_demo?: boolean; demo: boolean; unsolved_since: string;
};
export type LiveEvent = { id?: number; sig: string; name: string; data: Record<string, any>; ts: string; is_demo?: boolean };

type Ctx = { stats: Stats | null; events: LiveEvent[]; on: (fn: (e: LiveEvent) => void) => () => void; connected: boolean };
const LiveCtx = createContext<Ctx>({ stats: null, events: [], on: () => () => {}, connected: false });
export const useLive = () => useContext(LiveCtx);

export function LiveProvider({ children }: { children: ReactNode }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const subs = useRef(new Set<(e: LiveEvent) => void>());

  const load = useCallback(async () => {
    try { const r = await fetch("/api/stats", { cache: "no-store" }); if (r.ok) setStats(await r.json()); } catch {}
  }, []);

  useEffect(() => {
    load(); const t = setInterval(load, 15_000);
    const db = supa(); if (!db) return () => clearInterval(t);
    db.from("events").select("id, sig, name, data, ts, is_demo").order("ts", { ascending: false }).limit(40).then(({ data }) => data && setEvents(data as LiveEvent[]));
    const ch = db.channel("cipher-events")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "events" }, (p) => {
        const e = p.new as LiveEvent;
        setEvents((xs) => [e, ...xs].slice(0, 80));
        subs.current.forEach((fn) => fn(e));
        if (e.name !== "Committed") load();
      })
      .subscribe((s) => setConnected(s === "SUBSCRIBED"));
    return () => { clearInterval(t); db.removeChannel(ch); };
  }, [load]);

  const on = useCallback((fn: (e: LiveEvent) => void) => { subs.current.add(fn); return () => { subs.current.delete(fn); }; }, []);
  return <LiveCtx.Provider value={{ stats, events, on, connected }}>{children}</LiveCtx.Provider>;
}

/** Ticking clock for countdowns. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}
