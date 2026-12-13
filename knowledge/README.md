# Agent knowledge folders

Every agent in `.claude/agents/` has a folder here with two parts:
- `docs/`: reference notes taken from the official documentation. Each note starts with its source links and the date it was retrieved.
- `examples/`: small, correct worked examples that show what good looks like. Every runnable one is run by `verify.sh`.

Each agent file has a **Before you answer** section: read every file in your folder first and prefer it over memory. `docs/decisions.md` still overrides everything. `agent-builder` owns this folder.

## Run the examples
```bash
cd knowledge && npm install && npm run verify
```
Needs Node 22+ (examples use `--experimental-strip-types`) and Chromium for Playwright (`npx playwright install chromium` if you don't have it). No API keys and no network: Claude, GitHub, Open-Meteo, Netlify Blobs and Supabase are faked or run from recorded fixtures, local servers and PGlite (Postgres in WASM). If a native Postgres server is installed, the RLS suite also runs on it; otherwise that line is skipped. Dependency versions are pinned in `package.json`.

Last full run (2026-12-13): **34 passed, 0 failed** (including the native Postgres 16 RLS run).

## Index
| Agent | docs/ (sources) | examples/ (✔ = run by verify.sh) |
| --- | --- | --- |
| `open-meteo-integration` | forecast API, marine API, terms and limits, time zones and caching (open-meteo.com) | ✔ 01 build URLs · ✔ 02 zod parse + merge of real South Beach fixtures · ✔ 03 network-first cache |
| `beach-scoring-analyst` | NOAA heat index, Beaufort scale (NOAA WPC), NWS rip currents, Florida beach flags (FL DEP), WMO codes (Open-Meteo); `sources-not-refetched.md` | ✔ 01 gates + verdict tests · ✔ 02 score the real fixture · 03 verdict copy |
| `pwa-mobile-engineer` | manifest and installability, install prompts on iOS and Android, service worker lifecycle and caching, maskable icons, iOS Home Screen web apps (MDN, web.dev, WebKit) | ✔ 01 manifest check · ✔ 02 offline app in real Chromium · ✔ 03 install-UI decision table |
| `frontend-engineer` | backdrop-filter and user preferences, live regions, `<dialog>`, web-vitals budgets (MDN, web.dev) | 01 verdict card · 02 streamed chat · ✔ 03 axe WCAG 2.2 AA + focus, targets and reduced motion on both |
| `ui-designer-apple-liquid-glass` | HIG materials, color, typography, dark mode, app icons, motion, accessibility (Apple) | 01 design tokens · ✔ 02 contrast check of 224 token pairs · 03 verdict card spec |
| `ux-designer-apple-hig` | HIG layout, accessibility, writing, alerts, buttons, tab bars, toolbars, onboarding, loading, sheets (Apple) | 01 beach-picking flow · 02 approve-and-deploy flow · ✔ 03 UI copy checker |
| `security-engineer` | OWASP password storage, session management, CSRF, LLM prompt injection, CSP/secrets/input validation; GitHub fine-grained PATs | ✔ 01 scrypt hashing · ✔ 02 session cookie + CSRF · ✔ 03 commit path allow-list |
| `agent-console-engineer` | Claude models, Messages API, streaming events, tool-use loop (platform.claude.com); GitHub contents API, Git trees/commits/refs (docs.github.com) | ✔ 01 tool loop with the real SDK and fake fetch · ✔ 02 atomic multi-file commit · ✔ 03 SSE relay |
| `netlify-engineer` | functions API and config, limits, environment variables, Blobs, rate limiting, headers and CSP (docs.netlify.com) | ✔ 01 netlify.toml check · ✔ 02 function type-checked + called · ✔ 03 Blobs conditional writes on a local server |
| `qa-engineer` | axe accessibility testing, network mocking, service workers, emulation, locators and config (playwright.dev) | ✔ 01 Playwright e2e on iPhone + Android projects · ✔ 02 Vitest boundary tests |
| `software-architect` | Vite env and build targets (vite.dev), TypeScript strict options (typescriptlang.org), Netlify Functions overview | 01 ADR: browser calls Open-Meteo · ✔ 02 shared types under strict `tsc` (good compiles, bad fails with the 2 expected errors) |
| `orchestrator` | Claude Code subagents: delegation, parallel/background, nesting, `--agent` (code.claude.com); phase gates and review routing | 01 plan file · ✔ 02 plan checker (waves, shared paths, cycles; checks any plan file given as an argument) · 03 parallel dispatch + hand-off routing |
| `agent-builder` | subagent frontmatter, skills reference (code.claude.com), evaluating changes | ✔ 01 valid agent · ✔ 02 valid skill (`claude plugin validate`) · ✔ 03 convention checker (14 agents, roster skill-matrix sync) + eval set |
| `supabase-auth-engineer` | Auth overview and sessions, passwords and reset, Login with Google, PKCE and redirect URLs, API keys, JWTs/signing keys/JWKS, supabase-js auth reference, RLS, managing user data (supabase.com docs via the docs repo); Google OAuth client set-up (Google); `sources-not-fetched.md` | ✔ 01 profiles migration + RLS + trigger (13 SQL tests on PGlite and on native Postgres when present, plus 2 mutation checks) · ✔ 02 function auth guard (jose ES256 + local JWKS; 401/403/200/503) · ✔ 03 supabase-js auth calls with a fake fetch (PKCE, Google, reset, sign-out; publishable key only) · ✔ strict `tsc` on 02 and 03 |

## What the examples caught
- **WMO 97 (heavy thunderstorm)** was missing from the thunderstorm gate in the docs and skills. It is fixed in `docs/01`, `docs/05` and two skills.
- The **dark glass token** failed contrast (4.44:1). It was raised from 0.80 to 0.86 alpha and all 224 pairs now pass.
- **supabase-js defaults to the implicit flow**, not PKCE, and **`getClaims()` does not check `iss` or `aud`**. Both are now explicit in the Supabase skills and the guard example.
- **`claude plugin validate`** only warns on a missing `description` and passes a `name` containing `:` or broken YAML in `tools`. `agent-builder/examples/03-eval/check-agents.ts` fails on those.

## Sources not retrieved (notes say so where it matters)
- EPA UV index, NWS lightning safety, Florida DOH Healthy Beaches: DNS failures from this environment. `beach-scoring-analyst/docs/sources-not-refetched.md` lists what to re-check.
- Netlify custom headers page: `headers-and-csp.md` relies on the project's docs/03, OWASP and MDN.
- GitHub "Git references" REST page: not retrieved. The `force: false` ref update is marked unverified.
- web.dev INP thresholds: the 200 ms figure is marked unverified.
- supabase.com and developers.google.com: blocked from this sandbox. Supabase guides were read from the docs repo (raw.githubusercontent.com); the Supabase Google page and two Google pages came through Firecrawl. `supabase-auth-engineer/docs/sources-not-fetched.md` lists the gaps.

## Updating a note
Re-read the official page, update the quote and the retrieved date, and re-run `npm run verify`. Keep each note short and keep the source links.
