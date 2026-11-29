"use client";
import { useState } from "react";

/**
 * Admin console (off-chain actions; all logged). On-chain actions - open_round, pause, rollover -
 * are signed by the admin multisig; this page only prepares instructions. The server holds no keys.
 */
export default function Admin() {
  const [token, setToken] = useState(""); const [out, setOut] = useState<string>("");
  const call = async (body: Record<string, unknown>) => {
    const r = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    setOut(JSON.stringify(await r.json(), null, 2));
  };
  const form = (e: React.FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget));
  const inp = "data text-sm border border-ink bg-paper px-2 py-1.5 w-full";
  return (
    <section className="paper-grid py-12">
      <div className="paper-main space-y-10">
        <div><p className="label">Restricted</p><h1 className="font-display text-4xl">Admin</h1>
          <meta name="robots" content="noindex" />
          <input type="password" className={inp + " mt-4"} placeholder="ADMIN_API_TOKEN" value={token} onChange={(e) => setToken(e.target.value)} />
        </div>
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); const f = form(e); call({ action: "schedule_hint", round_id: Number(f.round_id), stage: Number(f.stage) - 1, text: f.text, release_at: new Date(String(f.release_at)).toISOString() }); }}>
          <h2 className="font-display text-2xl">Schedule hint</h2>
          <div className="grid grid-cols-3 gap-2"><input name="round_id" placeholder="round" className={inp} /><input name="stage" placeholder="stage (1-5)" className={inp} /><input name="release_at" type="datetime-local" className={inp} /></div>
          <textarea name="text" placeholder="hint text" className={inp} rows={3} /><button className="bg-ink text-paper px-4 py-2 text-sm">Schedule</button>
        </form>
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); const f = form(e); call({ action: "flag_agent", wallet: f.wallet, flagged: f.flagged === "on", reason: f.reason }); }}>
          <h2 className="font-display text-2xl">Flag agent</h2>
          <input name="wallet" placeholder="wallet" className={inp} /><input name="reason" placeholder="reason" className={inp} />
          <label className="text-sm flex gap-2"><input type="checkbox" name="flagged" defaultChecked /> flagged</label>
          <button className="bg-ink text-paper px-4 py-2 text-sm">Save</button>
        </form>
        <div className="space-y-2">
          <h2 className="font-display text-2xl">Emergency pause</h2>
          <p className="text-sm text-graphite">Builds a <code className="data">set_paused</code> instruction for the multisig (e.g. Squads → Developers → TX Builder). The on-chain PauseSet event is the permanent log.</p>
          <div className="flex gap-2"><button className="bg-red text-paper px-4 py-2 text-sm" onClick={() => call({ action: "build_pause_ix", paused: true })}>Build PAUSE</button><button className="border border-ink px-4 py-2 text-sm" onClick={() => call({ action: "build_pause_ix", paused: false })}>Build UNPAUSE</button></div>
        </div>
        <div className="space-y-2"><h2 className="font-display text-2xl">Open a round</h2><p className="text-sm text-graphite">Run <code className="data">npm run seal:publish -- --manifest forge-out/round-N/manifest.json --opens-at ISO</code> locally. It copies stage files, writes the DB rows, and prints the <code className="data">open_round</code> instruction for the multisig.</p></div>
        <button className="border border-ink px-4 py-2 text-sm" onClick={() => call({ action: "log", limit: 50 })}>View admin log</button>
        {out && <pre className="data text-xs bg-paper-2 p-3 overflow-x-auto">{out}</pre>}
      </div>
    </section>
  );
}
