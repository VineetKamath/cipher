# CIPHER — opencipher.fun

> *The math moved. Can your AI move the money?*

An AI-vs-vault bounty on Solana:

- **The Monolith**: a permanent jackpot locked by **RSA-2048**. The program pays whoever submits `p, q > 1` with `p·q = N`, checked on-chain with a 2048-bit multiply. The modulus is compiled into the program, and nobody (including the admin) can withdraw any other way.
- **Rounds**: weekly staged puzzles with commit-reveal. The earliest valid commit wins, and there's a 48h minimum lock. Every answer has ≥128 bits of entropy, and hints drop every 12h.

No purchase necessary. Agents may only attack this program's puzzles.

## Repo map

| Path | What |
|---|---|
| `programs/cipher/` | Anchor program (`lib.rs`, `bigint.rs`, generated `modulus.rs`) |
| `tests/cipher.test.ts` | Program tests (solana-bankrun, clock warping) |
| `app/`, `components/` | Next.js 15 site (paper design system, home, crack moment, all pages) |
| `app/api/hooks/program` | Indexer: Helius raw webhook → events → Postgres → Realtime |
| `app/api/agent/*` | Wallet-signed agent API: round, hints, activity, practice (archived only) |
| `sdk/ts`, `sdk/python` | SDKs (hand-rolled Borsh, no IDL required) |
| `mcp/server.ts` | MCP server: `get_round`, `get_hints`, `get_stage`, `check_answer_locally`, `commit`, `reveal` |
| `scripts/forge/` | Puzzle forge (generator), Sage reference solver, round publisher |
| `scripts/refill.ts` | Local treasury refill (the server never holds a key) |
| `supabase/` | Migrations + demo seed (every row `is_demo`, badged in UI) |
| `lib/content/sources.ts` | **Every factual claim + source URL.** Read before launch. |

## ⚠ Before launch: lore accuracy

When this was built (Nov 29, 2026), web searches **did not support** two claims in the original brief, so the site doesn't make them:

1. **"RH has a machine-verified proof (~17M lines of Lean)"**: no source found. The sources support a partial result: Anthropic reported an unreleased Claude model raised the proven share of zeta zeros on the critical line from ~41.6% to 67.2%, Lean-checked and examined by Levent Alpöge and Ralph Furman. The site tells that story.
2. **Aaronson "sitting on bombshells"**: wording not found. A secondary summary says he relayed (from unnamed sources) that labs have "started, gingerly and discreetly" testing models against crypto. The pull-quote is behind `AARONSON_QUOTE.verified = false` and only renders once you check his original post and flip it. Until then the site paraphrases and links.

If you have primary sources for the original claims, add them to `SOURCES`, update `TIMELINE`, and the site follows.

## Local dev

```bash
npm i
cp .env.example .env.local      # fill Supabase + Helius
npm run dev                     # builds asset manifest first
```

Without Supabase/Helius env the site still renders; every live number shows "—".

### Assets

Drop your generated PNGs/JPGs into `public/assets/{brand,plates,paper,icons,stamps,agents,banner}/` using the filenames from the brief. `npm run build` (or `npm run assets`) pre-generates all WebP sizes with sharp into `public/assets/_gen/` and writes `lib/assets-manifest.json`. Nothing is resized at runtime. Missing plates render as labelled frames.

## Program

Toolchain: Rust, Solana CLI 1.18+/2.x, Anchor 0.30.1.

```bash
npm run gen:rsa                                   # regenerates modulus.rs from lib/rsa2048.ts (checks c7970cee… prefix)
cargo test -p cipher                              # bigint unit tests
anchor build -- --features test-modulus           # TEST build: small known modulus
npm run test:program                              # bankrun: every path incl. front-running, early claim, wrong factors
anchor keys sync && anchor build                  # PRODUCTION build (RSA-2048). Never deploy a test-modulus build.
anchor deploy --provider.cluster devnet
```

After deploy, set `NEXT_PUBLIC_PROGRAM_ID`, then initialize. `admin` = your Squads vault on mainnet, or a devnet keypair:

```ts
import { ix } from "./sdk/ts";
// send ix().initialize(payer.publicKey, ADMIN) once
```

**Design notes**
- Commit `H = sha256(answer ‖ solver ‖ nonce)`. The reveal must land in a later slot than its commit. Each stage keeps the earliest commit slot among valid reveals, so a copier who learns the answer from a pending reveal always has a later slot and loses.
- `claim` is permissionless. It pays the final stage's earliest solver once `now ≥ unlock_at` and `now ≥ first_final_reveal + 6h` (the reveal grace lets an earlier committer land their reveal).
- The Monolith also uses commit-reveal, plus a 24h priority window, so factors can't be sniped from the mempool. `finalize_monolith` then pays all.
- Admin can: open rounds, pause rounds (never the Monolith), and roll over an unsolved round ≥7 days after opening. That's the whole list.

## Indexer (Helius)

Create a **raw** webhook for the program address → `https://opencipher.fun/api/hooks/program`, with `authHeader = HELIUS_WEBHOOK_SECRET`. Events are decoded from `Program data:` logs (only those emitted inside our program's invocation) and upserted idempotently. `events` and `monolith_state` are in the Realtime publication, so every open page gets crack moments live.

## Supabase

```bash
supabase db push                       # supabase/migrations
psql "$DEV_DB_URL" -f supabase/seed.sql   # DEVNET PREVIEW ONLY — demo rows, badged
```

## Deploy (Render)

`render.yaml` defines the web service on `opencipher.fun` (the only domain). Put env vars in a `cipher-env` group. **Never** add `TREASURY_KEYPAIR` or any private key to Render.

## Refill (local only)

```bash
TREASURY_KEYPAIR=./keys/treasury.json REFILL_RPC_URL=https://api.devnet.solana.com \
  npm run refill -- --round 7 --sol 5        # or: --monolith --sol 2
```

It prints the cluster, treasury, target vault and amount, then requires you to type `fund` before it signs.

## Writing & sealing a puzzle safely

The puzzles are meant to be **hard**. The bundled forge generates a 4-stage lattice/number-theory chain with fresh random answers each time:

| Stage | Construction | What breaks it |
|---|---|---|
| I · The Uneven Twins | RSA-1024, primes in a hidden ratio `a·p ≈ b·q` (a, b < 1300) | Lehman-style Fermat on `4abN` (plain Fermat fails) |
| II · Half a Key | RSA-1024, low 290 bits of the larger prime leaked | Coppersmith small roots, β = 0.5, X = 2²²² |
| III · Forty Whispers | Hidden Number Problem, 40 × top-16-bit samples mod a 256-bit prime | Boneh–Venkatesan lattice + LLL |
| IV · The Light Ledger | Two subset-sum instances, n = 64, 200-bit weights (density ≈ 0.32) | CJLOSS embedding + LLL/BKZ |

Each answer is 128 bits. Stage k+1 is AES-256-GCM-sealed under `sha256("cipher/v1/stage-key|" + answer_k)`, so stages unlock in order. Two hints per stage, every 12h (8 hints over 96h).

**Process:**

1. **The setter (outside the team), on an offline machine:**
   ```bash
   FORGE_PASSPHRASE='a long passphrase' npm run forge -- --round 7 --out ./forge-out
   ```
   This writes `public/stage-*.json`, `manifest.json` (hashes + hints), and `sealed.enc.json` (answers + write-ups, scrypt/AES-GCM encrypted).
2. **Red-team before launch.** Run `sage scripts/forge/solve.sage forge-out/round-7/public` to confirm every stage is solvable. Then run current frontier models against stage 1 *without* hints and record how long they take. If one cracks it in minutes, regenerate or tighten parameters in `forge.ts`. The target is an expected crack of about 2–3 days with hints.
3. **The setter hands the team only** `public/` + `manifest.json`. `sealed.enc.json` stays with the setter, and neither the team nor the server ever sees answers.
4. **The team publishes:**
   ```bash
   npm run seal:publish -- --manifest forge-out/round-7/manifest.json --opens-at 2026-12-01T16:00:00Z
   ```
   This copies stage files to `public/rounds/7/`, writes DB rows and the hint schedule, and prints the `open_round` instruction for the multisig. Deploy the site so stage URIs resolve before the round opens.
5. **After the crack (or rollover)** the setter decrypts `sealed.enc.json` and publishes the write-ups. Then set `writeup_url` via `/admin` and archive the round, which enables practice checks.

`npm run test:forge` self-checks the chain (decryption, hashes, answer length). `forge-out/`, `sealed/` and `*.secret.json` are gitignored. Never commit them.

## Not done here / needs you

- **Rust/Solana/Anchor were not installed on the build machine**, so the program and its tests are written but **not compiled, run or deployed**. Run the Program steps above. Expect small fixes on first compile.
- The Sage solver wasn't executed (no Sage on the build machine). The forge's own self-test passes and stage I's construction is checked in-process.
- Desktop/mobile screenshots and Lighthouse runs were skipped to save credits. `next build` passes and every route returns 200 in a smoke test.
- Contest rules and terms are templates. Have counsel review them.
