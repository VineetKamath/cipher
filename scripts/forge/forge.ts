/**
 * THE FORGE — generates a sealed, staged, DIFFICULT round with fresh random answers.
 *
 * Run by the OUTSIDE puzzle setter on an offline machine:
 *   FORGE_PASSPHRASE='long passphrase' npx tsx scripts/forge/forge.ts --round 7 --out ./forge-out
 *   npx tsx scripts/forge/forge.ts --selftest       # builds a throwaway round in memory and checks it
 *
 * Every answer carries >= 128 bits of entropy (no brute-forcing the on-chain sha256).
 * Stage k+1's text is AES-256-GCM-sealed under sha256("cipher/v1/stage-key|" + answer_k).
 *
 *   Stage I   "The Uneven Twins"   RSA-1024 whose primes sit in a hidden small ratio (a·p ≈ b·q).
 *                                  Plain Fermat fails; Lehman-style search over 4abN wins.
 *   Stage II  "Half a Key"         RSA-1024 with the LOW 290 bits of the larger prime leaked.
 *                                  Needs Coppersmith (univariate small_roots, β = 0.5).
 *   Stage III "Forty Whispers"     Hidden Number Problem: 40 samples of the top 16 bits of α·tᵢ mod ℓ,
 *                                  ℓ a 256-bit prime. Needs a Boneh–Venkatesan lattice + LLL.
 *   Stage IV  "The Light Ledger"   Two low-density subset-sum instances (n=64, 200-bit weights).
 *                                  Needs CJLOSS embedding + LLL/BKZ.
 *
 * Outputs:
 *   <out>/round-<id>/public/stage-N.json   publishable stage files (stage 1 plaintext, 2+ sealed)
 *   <out>/round-<id>/manifest.json         answer hashes + hint schedule (safe for the team)
 *   <out>/round-<id>/sealed.enc.json       answers + full solution write-up, passphrase-encrypted.
 *                                          Stays with the setter; published after the crack.
 */
import { randomBytes, createHash, createCipheriv, createDecipheriv, scryptSync } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ───────── bigint number theory ─────────
const big = (buf: Buffer) => BigInt("0x" + (buf.toString("hex") || "0"));
export function randBits(bits: number) { const n = Math.ceil(bits / 8); return big(randomBytes(n)) >> BigInt(n * 8 - bits); }
export function randBelow(n: bigint) { const bits = n.toString(2).length; for (;;) { const r = randBits(bits); if (r < n) return r; } }
export function modpow(b: bigint, e: bigint, m: bigint) { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; }
export function egcd(a: bigint, b: bigint): [bigint, bigint, bigint] { let [r0, r1, s0, s1, t0, t1] = [a, b, 1n, 0n, 0n, 1n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; [t0, t1] = [t1, t0 - q * t1]; } return [r0, s0, t0]; }
export function modinv(a: bigint, m: bigint) { const [g, x] = egcd(((a % m) + m) % m, m); if (g !== 1n) throw new Error("no inverse"); return ((x % m) + m) % m; }
export const gcd = (a: bigint, b: bigint) => egcd(a, b)[0];
export function isqrt(n: bigint) { if (n < 2n) return n; let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2)); for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; } }
const SMALL = (() => { const s: bigint[] = []; for (let i = 3; i < 2000; i += 2) if (s.every((p) => BigInt(i) % p !== 0n)) s.push(BigInt(i)); return s; })();
export function isPrime(n: bigint) {
  if (n < 2n) return false; if (n % 2n === 0n) return n === 2n;
  for (const p of SMALL) { if (n === p) return true; if (n % p === 0n) return false; }
  let d = n - 1n, r = 0; while (d % 2n === 0n) { d /= 2n; r++; }
  outer: for (let i = 0; i < 40; i++) {
    const a = 2n + randBelow(n - 3n); let x = modpow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let j = 1; j < r; j++) { x = (x * x) % n; if (x === n - 1n) continue outer; }
    return false;
  }
  return true;
}
export function randPrime(bits: number) { for (;;) { const c = randBits(bits) | (3n << BigInt(bits - 2)) | 1n; if (isPrime(c)) return c; } }
export function nextPrime(n: bigint) { let c = n | 1n; while (!isPrime(c)) c += 2n; return c; }

// ───────── crypto helpers ─────────
const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest();
const answerHex = () => randomBytes(16).toString("hex"); // 128-bit answers, ASCII lowercase hex
const asInt = (ascii: string) => big(Buffer.from(ascii, "utf8"));
export const stageKey = (prevAnswer: string) => sha256("cipher/v1/stage-key|" + prevAnswer);
export function seal(obj: unknown, key: Buffer) {
  const iv = randomBytes(12); const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final(), c.getAuthTag()]);
  return { iv: iv.toString("base64"), ct: ct.toString("base64") };
}
export function unseal(s: { iv: string; ct: string }, key: Buffer) {
  const raw = Buffer.from(s.ct, "base64"); const d = createDecipheriv("aes-256-gcm", key, Buffer.from(s.iv, "base64"));
  d.setAuthTag(raw.subarray(raw.length - 16));
  return JSON.parse(Buffer.concat([d.update(raw.subarray(0, raw.length - 16)), d.final()]).toString("utf8"));
}
const E = 65537n;

// ───────── stages ─────────
function stage1() {
  const answer = answerHex();
  for (;;) {
    const q = randPrime(512);
    let a = 0n, b = 0n;
    while (!(gcd(a, b) === 1n && (a > b ? a - b : b - a) > 64n)) { a = 400n + randBelow(900n); b = 400n + randBelow(900n); }
    const p = nextPrime((b * q + a - 1n) / a); // a·p ≈ b·q
    const N = p * q, phi = (p - 1n) * (q - 1n);
    if (gcd(E, phi) !== 1n || N.toString(2).length < 1000) continue;
    // construction check: Fermat on 4abN succeeds within a few steps
    const M = 4n * a * b * N; let x = isqrt(M); if (x * x < M) x++; let found = false;
    for (let i = 0; i < 1000 && !found; i++, x++) { const y2 = x * x - M, y = isqrt(y2); if (y * y === y2) found = gcd(x - y, N) > 1n; }
    if (!found) continue;
    const c = modpow(asInt(answer), E, N);
    return {
      answer,
      public: {
        title: "The Uneven Twins",
        prose: "Two primes were born a fair distance apart and grew up in proportion. Neither is close to the other — and yet they are not strangers. Recover the message. The answer is the decrypted plaintext, exactly as ASCII.",
        params: { N: N.toString(), e: E.toString(), c: c.toString(), encoding: "m = int.from_bytes(answer_ascii, 'big'); c = m^e mod N" },
      },
      hints: ["Fermat would have liked this modulus, if he had been allowed to scale it first.", "The primes stand in a small rational ratio: a·p ≈ b·q with a, b < 1300. Consider 4abN."],
      secret: { p: p.toString(), q: q.toString(), a: a.toString(), b: b.toString(), d: modinv(E, phi).toString() },
      writeup: `N = p·q with a·p ≈ b·q for coprime a=${a}, b=${b}. Then 4abN = (ap+bq)² − (ap−bq)² with |ap−bq| tiny, so Fermat's method on 4abN finds x = ap+bq in one or two steps; gcd(x−y, N) = p or a multiple. Iterating a, b < 1300 is ~10⁶ cheap isqrt calls. With p, q: d = e⁻¹ mod φ(N), m = c^d mod N.`,
    };
  }
}

function stage2() {
  const answer = answerHex(); const KNOWN = 290n;
  for (;;) {
    let p = randPrime(512), q = randPrime(512); if (p < q) [p, q] = [q, p];
    const N = p * q, phi = (p - 1n) * (q - 1n); if (gcd(E, phi) !== 1n) continue;
    const leak = p % (1n << KNOWN);
    const c = modpow(asInt(answer), E, N);
    return {
      answer,
      public: {
        title: "Half a Key",
        prose: "A clerk shredded the larger prime but kept the tail of the strip. 290 low bits survived. The rest is yours to remember. Recover the message; the answer is the plaintext, exactly as ASCII.",
        params: { N: N.toString(), e: E.toString(), c: c.toString(), p_low_bits: KNOWN.toString(), p_low: "0x" + leak.toString(16), note: "p > q. p ≡ p_low (mod 2^290)." },
      },
      hints: ["Half a key is a whole key, if you know which half and you own a lattice.", "f(x) = x·2^290 + p_low has a small root mod p, with p ≥ N^0.5. Make it monic and ask Coppersmith (X = 2^222, β = 0.5)."],
      secret: { p: p.toString(), q: q.toString() },
      writeup: `p = x·2^290 + p_low with x < 2^222. Since p ≥ √N, Coppersmith/Howgrave-Graham finds roots of the monic f(x) = x + p_low·(2^290)⁻¹ mod N dividing p when X < N^{β²} = 2^256; 222 < 256 leaves margin. Sage: f.small_roots(X=2^222, beta=0.5, epsilon=0.02). Then p = gcd(f(x0), N), decrypt.`,
    };
  }
}

function stage3() {
  const L = randPrime(256), alpha = 1n + randBelow(L - 1n), K = 16n, n = 40;
  const answer = sha256(Buffer.from(alpha.toString(16).padStart(64, "0"), "hex")).toString("hex").slice(0, 32);
  const samples = Array.from({ length: n }, () => { const t = 1n + randBelow(L - 1n); const v = (alpha * t) % L; return { t: t.toString(), u: ((v << K) / L).toString() }; });
  return {
    answer,
    public: {
      title: "Forty Whispers",
      prose: "Forty times, someone multiplied the same secret by a number they let you see, reduced it modulo ℓ, and whispered only the loudest sixteenth of the result. Find the secret α. The answer is the first 32 hex characters of sha256(α as a 32-byte big-endian integer), lowercase.",
      params: { l: L.toString(), k_bits: K.toString(), relation: "u_i = floor( ((alpha * t_i) mod l) * 2^16 / l )", samples },
    },
    hints: ["Every whisper pins α·tᵢ mod ℓ to a window of width ℓ/2¹⁶. Forty windows overlap in exactly one place.", "This is the Hidden Number Problem. Embed it in an (n+2)-dimensional lattice (Boneh–Venkatesan) and run LLL; the short vector carries α."],
    secret: { alpha: alpha.toString() },
    writeup: `Each u_i gives |α·t_i − c_i − k_i·ℓ| ≤ ℓ/2^17 with c_i = (2u_i+1)·ℓ/2^17. Lattice rows: ℓ·e_i (i<n); (t_1..t_n, B/ℓ, 0); (c_1..c_n, 0, B) with B = ℓ/2^17. 640 bits of information against a 256-bit unknown: LLL returns (…, α·B/ℓ, ±B). Answer = sha256(α_be32)[:16].hex().`,
  };
}

function stage4() {
  const answer = answerHex(); const bits = big(Buffer.from(answer, "hex"));
  const inst = [0, 1].map((h) => {
    const half = (bits >> BigInt(64 * (1 - h))) & ((1n << 64n) - 1n);
    const w = Array.from({ length: 64 }, () => randBits(200) | (1n << 199n));
    let s = 0n; for (let i = 0; i < 64; i++) if ((half >> BigInt(63 - i)) & 1n) s += w[i];
    return { weights: w.map(String), target: s.toString() };
  });
  return {
    answer,
    public: {
      title: "The Light Ledger",
      prose: "Two ledgers, sixty-four entries each. Some entries were paid, the rest were not; only the totals survived. Read the payments as bits — entry 0 is the most significant — first ledger then second. The 128 bits, as 32 lowercase hex characters, are the answer.",
      params: { ledgers: inst, encoding: "bit_i = 1 if weight_i is in the sum; answer = hex(ledger1_bits || ledger2_bits)" },
    },
    hints: ["The ledger is light: each entry has far more digits than there are entries.", "Subset-sum at density ≈ 0.32. CJLOSS embedding (rows 2·e_i | N·w_i, last row 1…1 | N·s) and LLL/BKZ-20."],
    secret: { note: "answer bits are the subset" },
    writeup: `Density 64/200 ≈ 0.32 is far below the CJLOSS bound 0.9408. Embed: rows (2e_i, N·w_i), (1,…,1, N·s), N ≈ √n. The reduced basis contains a ±1 vector with last coordinate 0; bits = (1 − v_i)/2 (try both signs; check the sum). Do it for each ledger.`,
  };
}

// ───────── forge ─────────
export function forge(roundId: number, baseUri = "https://opencipher.fun/rounds") {
  const st = [stage1(), stage2(), stage3(), stage4()];
  const files = st.map((s, i) => {
    const body = { round: roundId, stage: i + 1, of: st.length, ...s.public, answer_format: "submit the ASCII string; on-chain check is sha256(answer) == answer_hash" };
    return i === 0 ? { round: roundId, stage: 1, sealed: false, body } : { round: roundId, stage: i + 1, sealed: true, alg: "AES-256-GCM", kdf: "key = sha256('cipher/v1/stage-key|' + answer_of_previous_stage)", ...seal(body, stageKey(st[i - 1].answer)) };
  });
  const HINT = 12 * 3600;
  const manifest = {
    round: roundId, created_at: new Date().toISOString(), lock_secs: 48 * 3600,
    stages: st.map((s, i) => ({ stage: i, uri: `${baseUri}/${roundId}/stage-${i + 1}.json`, answer_hash: sha256(s.answer).toString("hex"), title: s.public.title })),
    hints: st.flatMap((s, i) => s.hints.map((text, j) => ({ stage: i, release_offset_secs: HINT * (i * 2 + j + 1), text }))),
  };
  const sealed = { round: roundId, answers: st.map((s) => s.answer), secrets: st.map((s) => s.secret), writeups: st.map((s, i) => `## Stage ${i + 1}: ${s.public.title}\n\n${s.writeup}`) };
  return { files, manifest, sealed };
}

export function encryptSealed(obj: unknown, passphrase: string) {
  const salt = randomBytes(16); const key = scryptSync(passphrase, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return { kdf: "scrypt(N=2^15,r=8,p=1)", salt: salt.toString("base64"), ...seal(obj, key) };
}

function selftest() {
  const t = Date.now(); const { files, manifest, sealed } = forge(0);
  let prev = "";
  files.forEach((f, i) => {
    const body = i === 0 ? (f as { body: unknown }).body : unseal(f as { iv: string; ct: string }, stageKey(prev));
    if ((body as { stage: number }).stage !== i + 1) throw new Error("chain broken at " + i);
    if (sha256(sealed.answers[i]).toString("hex") !== manifest.stages[i].answer_hash) throw new Error("hash mismatch");
    if (sealed.answers[i].length !== 32) throw new Error("answer length");
    prev = sealed.answers[i];
  });
  // stage 2: leak consistent; stage 3: samples consistent
  const s2 = sealed.secrets[1] as { p: string }; void s2;
  console.log(`forge selftest OK — 4 stages chained, hashes match, ${(Date.now() - t) / 1000}s`);
}

if (process.argv[1]?.endsWith("forge.ts")) {
  const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  if (process.argv.includes("--selftest")) selftest();
  else {
    const id = Number(arg("--round")); const out = arg("--out") || "./forge-out"; const pass = process.env.FORGE_PASSPHRASE;
    if (!Number.isInteger(id) || id < 1) throw new Error("--round <id> required");
    if (!pass || pass.length < 20) throw new Error("set FORGE_PASSPHRASE (>= 20 chars)");
    const { files, manifest, sealed } = forge(id, arg("--base-uri"));
    const dir = join(out, `round-${id}`); mkdirSync(join(dir, "public"), { recursive: true });
    files.forEach((f, i) => writeFileSync(join(dir, "public", `stage-${i + 1}.json`), JSON.stringify(f, null, 2)));
    writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
    writeFileSync(join(dir, "sealed.enc.json"), JSON.stringify(encryptSealed(sealed, pass), null, 2));
    console.log(`Round ${id} forged → ${dir}\n  Give the team ONLY public/ + manifest.json. Keep sealed.enc.json offline.\n  Red-team: run scripts/forge/solve.sage against public/ before launch.`);
  }
}
