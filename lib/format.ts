export const DASH = "-";

export const sol = (lamports?: number | null) =>
  lamports == null ? DASH : (lamports / 1e9).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " SOL";

export const num = (n?: number | null) => (n == null ? DASH : n.toLocaleString("en-US"));

export const short = (s?: string | null, n = 4) => (!s ? DASH : `${s.slice(0, n)}…${s.slice(-n)}`);

export function hms(secs: number) {
  if (!isFinite(secs)) return DASH;
  secs = Math.max(0, Math.floor(secs));
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function duration(secs?: number | null) {
  if (secs == null) return DASH;
  const d = Math.floor(secs / 86400), h = Math.floor((secs % 86400) / 3600), m = Math.floor((secs % 3600) / 60);
  return d ? `${d}d ${h}h ${m}m` : h ? `${h}h ${m}m` : `${m}m`;
}
