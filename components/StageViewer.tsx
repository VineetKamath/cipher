"use client";
import { useEffect, useState } from "react";

type StageFile = { round: number; stage: number; sealed: boolean; body?: Body; iv?: string; ct?: string; kdf?: string };
type Body = { title: string; prose: string; params: Record<string, unknown>; answer_format?: string };

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Unseal stage k with answer k-1 - entirely in the browser (key = sha256("cipher/v1/stage-key|" + answer)). Nothing is sent anywhere. */
async function unseal(f: StageFile, prev: string): Promise<Body> {
  const k = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cipher/v1/stage-key|" + prev.trim()));
  const key = await crypto.subtle.importKey("raw", k, "AES-GCM", false, ["decrypt"]);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(f.iv!) }, key, b64(f.ct!));
  return JSON.parse(new TextDecoder().decode(pt));
}

export function StageViewer({ uri, index, solved }: { uri: string; index: number; solved: boolean }) {
  const [file, setFile] = useState<StageFile | null>(null);
  const [body, setBody] = useState<Body | null>(null);
  const [prev, setPrev] = useState(""); const [err, setErr] = useState(""); const [open, setOpen] = useState(index === 0);
  useEffect(() => {
    fetch(uri).then((r) => (r.ok ? r.json() : null)).then((f: StageFile | null) => { setFile(f); if (f && !f.sealed && f.body) setBody(f.body); }).catch(() => setFile(null));
  }, [uri]);

  return (
    <div className={`border ${solved ? "border-verdigris" : "border-ink"} p-4 md:p-6 my-6`}>
      <button className="w-full flex justify-between items-baseline text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="font-display text-2xl"><span className="data text-red mr-3">{String(index + 1).padStart(2, "0")}</span>{body?.title ?? (file?.sealed ? "Sealed stage" : "Stage")}</span>
        <span className={`label ${solved ? "!text-verdigris" : ""}`}>{solved ? "solved" : file?.sealed && !body ? "sealed" : "open"}</span>
      </button>
      {open && (
        <div className="mt-4">
          {!file && <p className="text-graphite">Stage file unavailable - <a className="ref" href={uri}>{uri}</a></p>}
          {file?.sealed && !body && (
            <form className="flex flex-col sm:flex-row gap-2" onSubmit={async (e) => { e.preventDefault(); setErr(""); try { setBody(await unseal(file, prev)); } catch { setErr("That key does not open this stage."); } }}>
              <label className="sr-only" htmlFor={`k${index}`}>Previous stage answer</label>
              <input id={`k${index}`} value={prev} onChange={(e) => setPrev(e.target.value)} placeholder={`answer to stage ${index}`} className="data text-sm border border-ink bg-paper px-3 py-2 flex-1" autoComplete="off" spellCheck={false} />
              <button className="bg-ink text-paper px-4 py-2 text-sm">Unseal locally</button>
              {err && <p className="text-red text-sm self-center">{err}</p>}
            </form>
          )}
          {body && (
            <div>
              <p className="prose-paper">{body.prose}</p>
              <details className="mt-4"><summary className="label cursor-pointer">parameters (JSON)</summary>
                <pre className="data text-[11px] bg-paper-2 p-3 mt-2 overflow-x-auto max-h-96">{JSON.stringify(body.params, null, 2)}</pre>
              </details>
              {body.answer_format && <p className="label mt-3">{body.answer_format}</p>}
            </div>
          )}
          <p className="label mt-4"><a className="hover:text-red" href={uri}>raw stage file ↗</a></p>
        </div>
      )}
    </div>
  );
}
