# 03 — Architecture: static Netlify site + Netlify Functions

Researched 2026-12-13 against Netlify's current docs (Functions overview, API reference, configuration, background functions, environment variables, Blobs, rate limiting, build hooks). Links at the end.

---

## 1. Shape of the system

Updated 2026-12-13 for D6 (Supabase Auth and the `super_admin` role; amends D1). Role lookup: [ADR 0001](adr/0001-role-lookup-profiles-vs-custom-claims.md). Guard location: [ADR 0002](adr/0002-shared-function-code-in-lib.md).

```
   ┌──────────────────────────────── Browser / installed PWA ─────────────────────────────────┐
   │  Beach app (public, no login)       Agent Console (/console, super_admin only)            │
   │  - picks beach, renders verdicts    - lists agents, chat, proposals, Approve               │
   │  - service worker (offline cache;   - supabase-js: URL + publishable key, PKCE,            │
   │    never caches /api/**, Supabase     session in localStorage                              │
   │    responses or /auth/*)                                                                   │
   └────┬──────────────────────────────────────┬──────────────────────────┬─────────────────────┘
        │ (A) HTTPS, no key                    │ (B) supabase-js           │ (C) HTTPS + Authorization: Bearer <access token>
        ▼                                      ▼                           ▼
  api.open-meteo.com              Supabase Auth                      Netlify Functions (/api/*)
  marine-api.open-meteo.com       https://<project-ref>.supabase.co    every protected function first calls
                                  /auth/v1: sign up, log in,           _lib/auth/guard  ──(D) JWKS──► Supabase /auth/v1/.well-known/jwks.json
                                  reset, Google (PKCE), refresh        (401 / 403 / 503)──(E) role──► Supabase /rest/v1/profiles (RLS: own row)
                                        │                              ├─ agents (list)
                                        │ OAuth redirect                ├─ agent-chat (streaming)
                                        ▼                              ├─ jobs-start → agent-job (background, 15 min; no user token)
                                  accounts.google.com                  ├─ jobs-status
                                                                       ├─ proposals (list / get / reject)
                                                                       └─ proposals-approve ──► GitHub REST API (PAT, D5)
                                                                              │                       │ commit to main (D3)
                                                               Netlify Blobs  │                       ▼
                                                    (jobs, proposals, rate counters)            Netlify CD: rebuild + deploy
                                                               Claude API ◄── agent-chat / agent-job
```

Everything user-facing is static files on Netlify's CDN. Server code exists **only** for the Agent Console, because that is the only part that needs secrets (Claude API key, GitHub token). Supabase is a managed service for identity and roles only (D6): no Beach Day code runs there, and console state stays in Netlify Blobs. `auth-login` and `auth-logout` are **superseded by D6**: login, logout and password reset happen in the browser with supabase-js.

### Data flow

| Step | From → to | What travels | Keys and checks |
| --- | --- | --- | --- |
| A | Browser → Open-Meteo | Forecast and marine requests | No key. Unchanged by D6; the beach app works signed out (assumed; decisions.md "Still open" 4) |
| B | Browser ↔ Supabase Auth | Sign up (email confirmation on), password log in, Google (`signInWithOAuth`, redirect to `<site>/auth/callback`), reset (`<site>/auth/reset`), token refresh, `signOut({ scope: "local" })` | `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` (public by design). PKCE flow. Google returns to `https://<project-ref>.supabase.co/auth/v1/callback`, then Supabase redirects to an allow-listed site URL |
| C | Browser → our functions | `Authorization: Bearer <access token>` on every console call. Never the refresh token | Origin check stays as defence in depth. Bearer tokens are not sent automatically, so the CSRF-token design is superseded |
| D | Function → Supabase JWKS | Public signing keys | jose `jwtVerify`: issuer `<SUPABASE_URL>/auth/v1`, audience `authenticated`, ES256/RS256 only, `exp` and `sub` required. Fail → **401**. (`getClaims()` alone does not check `iss`/`aud`; ADR 0001) |
| E | Function → Supabase Data API | `select role from profiles where id = sub` | `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` in `apikey`, the caller's token in `Authorization`, so RLS returns only their row. One attempt. Not `super_admin` or no row → **403**; upstream error → **503** (fail closed) |
| F | Function → Claude, GitHub, Blobs | Chat, proposals, the Approve commit | Only after the guard passes. Approve records the approver's Supabase user id (never the email) in the commit message |

Never used anywhere: the Supabase secret key and the legacy `service_role` key (D6). Nothing about the token or the role is cached across requests (ADR 0001; jose's in-memory JWKS public-key cache is an open `security-engineer` item). The background function `agent-job` has no user token: it trusts `JOB_INVOKE_SECRET` and the Blobs job record that the guarded `jobs-start` wrote (`docs/04-agent-console.md` §5).

### Decision: call Open-Meteo from the browser

- Open-Meteo needs no key, so nothing is exposed (the API directory and Open-Meteo agree).
- Open-Meteo's terms rate-limit **per IP** and warn that apps on Netlify "might be rate-limited earlier than expected" because of shared egress IPs. Browser calls spread the load over users' own IPs.
- It removes a function invocation (and its cold start) from the main user path.

Alternative kept in reserve (if CORS, quotas or latency become a problem): a **Scheduled Function** (30 s limit) that fetches all ~10 beaches every hour (the API accepts comma-separated coordinates) and writes the JSON to Netlify Blobs; the app then reads `/api/forecast`. That is about 48 calls/day. Verify first how Open-Meteo counts multi-location calls against the quota.

---

## 2. Repository layout (proposed)

Planned, not created yet (D6 adds `src/auth/`, `src/types/`, `supabase/` and `netlify/functions/_lib/auth/`).

```
/
├─ index.html, console.html           # entry points (Vite)
├─ src/
│  ├─ app/                            # beach UI (vanilla TS or a small framework)
│  ├─ console/                        # Agent Console UI (asks the functions; never decides access itself)
│  ├─ auth/                           # supabase-js browser client (PKCE), login / sign-up / reset / Google, /auth/callback, /auth/reset
│  ├─ scoring/                        # PURE functions + config (no DOM, no fetch) – shared & unit-tested
│  ├─ openmeteo/                      # typed client + zod schemas for responses
│  ├─ types/                          # shared types: forecast, scoring, beaches, console API, auth result and error body
│  └─ sw.ts                           # service worker
├─ public/
│  ├─ manifest.webmanifest, icons/, screenshots/
│  └─ _headers                        # CSP, manifest content-type, cache rules
├─ data/beaches.json
├─ supabase/
│  ├─ migrations/                     # profiles table, RLS, grants, handle_new_user trigger
│  ├─ tests/                          # RLS SQL tests (from knowledge/supabase-auth-engineer/examples/01-profiles-rls)
│  └─ runbook/                        # owner-only SQL run by the lead in the SQL editor (first super_admin); docs/06
├─ netlify/
│  └─ functions/
│     ├─ _lib/                        # shared function code; never a function itself (ADR 0002)
│     │  ├─ auth/guard.mts            # Supabase token + super_admin guard (supabase-auth-engineer; ADR 0001, 0002)
│     │  ├─ security/                 # Origin check, path allow-list, secret scan (security-engineer)
│     │  └─ …                         # rate-limit, budget, github, anthropic, blobs helpers
│     ├─ agents.mts
│     ├─ agent-chat.mts
│     ├─ jobs-start.mts  agent-job.mts (background)  jobs-status.mts
│     └─ proposals.mts   proposals-approve.mts
│        (auth-login.mts, auth-logout.mts: superseded by D6, not built)
├─ scripts/build-agents.mjs           # parses .claude/agents/*.md → generated agents.json for functions
├─ .claude/agents/*.md                # the agent team (also used by Claude Code)
├─ tests/ (unit, functions, e2e)
├─ docs/  (adr/ holds the team's ADRs)
└─ netlify.toml
```

Module boundaries for auth: only `src/auth/` imports supabase-js in the browser, and only `netlify/functions/_lib/auth/` imports it (plus jose) in functions. Other modules import the guard and the types from `src/types/`, never each other's internals. No module reads a Supabase secret or `service_role` key, because none is configured (D6).

Tooling recommendation: **Vite + TypeScript**, no heavy framework (Preact is fine if a team member prefers components). Netlify's docs recommend `@netlify/vite-plugin` so functions, Blobs and environment variables behave locally as in production; the Netlify CLI (`netlify dev`) is the fallback.

### `netlify.toml` sketch

Updated 2026-12-13 for D6. The runnable, checked copy is `knowledge/netlify-engineer/examples/01-netlify.toml` (checked by `01-check-netlify-toml.ts`). No secret and no Supabase key of any kind goes in this file.

```toml
[build]
  command = "node scripts/build-agents.mjs && npm run build"
  publish = "dist"

[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
  included_files = ["netlify/functions/_generated/agents.json"]

# D6: Supabase return pages are the SPA shell (rewrite, status 200), served fresh.
[[redirects]]
  from = "/auth/callback"
  to = "/index.html"
  status = 200

[[redirects]]
  from = "/auth/reset"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/auth/*"
  [headers.values]
    Cache-Control = "no-cache"

[[headers]]
  for = "/manifest.webmanifest"
  [headers.values]
    Content-Type = "application/manifest+json"

[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com https://<project-ref>.supabase.co; img-src 'self' data:; style-src 'self'; script-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"
    Referrer-Policy = "strict-origin-when-cross-origin"
    X-Content-Type-Options = "nosniff"
    Permissions-Policy = "geolocation=(), camera=(), microphone=()"
```

- `connect-src` names the exact project origin, never `*.supabase.co`. Google sign-in is a full-page redirect, so no Google origin is needed. There is no Realtime socket, so no `wss:` entry.
- The `/auth/*` rewrites and header come from `pwa-mobile-engineer` (T3). Netlify's redirect docs: rules are processed top to bottom, the first match wins, and `force` defaults to false, so a rewrite only applies where no static file exists (https://docs.netlify.com/manage/routing/redirects/overview/). Confirm on the first Deploy Preview that `/auth/callback?code=x` returns the app HTML with status 200 and `Cache-Control: no-cache`.
- Netlify headers "apply only to files Netlify serves from our own backing store", so `/api/*` responses set their own `Cache-Control: no-store` in code, and headers cannot differ per deploy context: Deploy Previews get the same CSP as production (https://docs.netlify.com/manage/routing/headers/).
- Netlify's file-based configuration supports `included_files` to bundle extra files with functions; a generated JSON module imported by the function also works and is simpler.

---

## 3. Netlify Functions: the facts that constrain the design

Modern Netlify Functions are files in `netlify/functions/` (D6 adds the guard, see "Shared code and the guard" below) with a default export `(req: Request, context: Context) => Response` and an exported `config` (path, method, rateLimit, background...). TypeScript files (`.mts`) need no extra tooling.

```ts
import type { Config, Context } from "@netlify/functions";

export default async (req: Request, context: Context) => {
  return Response.json({ ok: true });
};

export const config: Config = { path: "/api/hello", method: "GET" };
```

### Limits (Configuration → Default values)

| Setting | Default | Configurable? |
| --- | --- | --- |
| Region | `cmh` (US East, Ohio) for sites created after Oct 4 2023 | Yes |
| Memory | 1024 MB (1024–4096 via `memory`/`vcpu`) | Yes |
| **Synchronous execution limit** | **60 seconds** | No |
| **Streaming functions** | **60 seconds**, 20 MB response | No |
| Scheduled execution limit | 30 seconds | No |
| **Background execution limit** | **15 minutes** | No |
| Buffered request/response payload | 6 MB (≈4.5 MB for binary, base64) | No |
| Background request/response payload | **256 KB** | No |

Note: the older *Lambda-compatibility* page still says streaming has a "10 second execution limit". The current API reference and configuration page say 60 seconds. Design for 60 s but keep a margin (stop work at ~50 s), and confirm in a spike.

### Function types we use

| Type | How | Use in Beach Day |
| --- | --- | --- |
| Synchronous | default | agent list, proposal list / get / reject / approve, job start and status. Every one calls the auth guard first (D6) |
| **Streaming** | return `new Response(readableStream, { headers: { "content-type": "text/event-stream" } })` | agent chat (tokens appear as they are generated) |
| **Background** | `config.background = true` (or `-background` filename suffix) | long agent jobs; client gets an immediate empty **202**; no streaming; **retried after 1 min and again 2 min later on error** → must be idempotent |
| Scheduled | `config.schedule` (cron) | optional forecast cache, Blobs cleanup |
| Event handlers | export object with e.g. `deploySucceeded(event)` | mark an approved proposal as "deployed" |

`context` gives `ip` (for rate limiting/logging), `geo`, `requestId`, and `waitUntil(promise)` (finish work after the response, but still within the function's execution limit, so not a substitute for background functions).

### Shared code and the guard (D6, ADR 0002)

- Shared helpers live in `netlify/functions/_lib/`; the Supabase guard is `netlify/functions/_lib/auth/guard.mts` (`requireSuperAdmin`, `assertPublishableKey`). It is imported by every protected function and is **never itself a function**.
- **What Netlify's docs actually say** (Get started with functions, read 2026-12-13): a file directly in `netlify/functions/` is a function, and "if you use a subdirectory, the entry file must be named `index` or match the subdirectory name". The Get started, Overview and Configuration pages say **nothing** about underscore-prefixed folders being skipped, so the earlier shorthand "underscore folders aren't deployed" is not confirmed by the docs. Our protection is the entry-file rule: no file under `_lib/` is named `index.*` or `_lib.*`, and none directly in `_lib/auth/` is named `index.*` or `auth.*`. `guard.mts` satisfies this. Do not put a helper file straight into `netlify/functions/`, and do not use `_shared/` (ADR 0002).
- `01-check-netlify-toml.ts` (`checkFunctionLayout`) encodes this on a file list; CI should run it over `git ls-files netlify/functions`. After the first deploy, the Functions tab must list only our seven functions.
- The guard makes two outbound calls per console request (JWKS, then one `profiles` read; ADR 0001). Both go to the Supabase origin, count against Supabase's limits and not Netlify's, and add no extra Netlify invocation. They do add latency inside the 60 s synchronous and streaming limits (budget about 50 s of work, as above), and a Supabase outage returns 503 (fail closed). Functions are in `cmh` (US East); the Supabase region is still a lead item (decisions.md "Still open" 4), and the closer the two are, the smaller that latency.
- Env vars the functions read for auth: `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` only (section 4).

### Rate limiting (all plans, in code)

```ts
export const config: Config = {
  path: "/api/agent-chat",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] }, // 429 above the limit
};
```

Enforcement may lag up to ~10 s after a client crosses the threshold, so keep an application-level counter too (see `04-agent-console.md`).

---

## 4. Environment variables (secrets)

Updated 2026-12-13 for D6. Netlify's own text: environment variables have "a key name, scope, and one or more contextual values", and scopes "are available on Pro and Enterprise plans" (https://docs.netlify.com/build/environment-variables/overview/).

- Set them in the **Netlify UI / CLI / API**, not in `netlify.toml` (the docs recommend this to keep sensitive values out of the repository; `netlify.toml` values also override UI values).
- Mark the real secrets **"Contains secret values"** (Secrets Controller). Do **not** mark the four Supabase variables secret (see "Secret scanning" below).
- Restrict **scope to Functions** (scopes are a Pro/Enterprise feature). **Beach Day is on the Free plan (D4)**, so scopes are not available: every variable is also visible to the build. The build must never print or embed secrets.
- Use different values per **deploy context** if Deploy Previews should use a separate low-budget Claude key or no GitHub token at all (recommended: Deploy Previews get **no** `GITHUB_TOKEN`, so preview builds can never commit).
- Values <= 5,000 characters; keys alphanumeric + underscore, starting with a letter.
- Never prefix a secret with `VITE_` (Vite inlines `VITE_*` variables into the browser bundle).

| Variable | Read by | Contexts | Secret flag | Purpose |
| --- | --- | --- | --- | --- |
| `ANTHROPIC_API_KEY` | functions | production (previews: a low-budget key or none) | yes | Claude API (read automatically by `@anthropic-ai/sdk`) |
| `GITHUB_TOKEN` | functions | **production only** | yes | fine-grained PAT, `fcardenasfor/beachday` only, Contents read/write (D5) |
| `GITHUB_REPO` | functions | all | no | `fcardenasfor/beachday` |
| `GITHUB_BRANCH` | functions | all | no | `main` |
| `JOB_INVOKE_SECRET` | functions | production | yes | shared secret so only our own functions can trigger the background job |
| `DAILY_REQUEST_BUDGET` | functions | all | no | e.g. `200`, app-level cap on Claude calls per day |
| `VITE_SUPABASE_URL` | Vite build (browser) | all | **no** | `https://<project-ref>.supabase.co`; public by design (D6) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Vite build (browser) | all | **no** | `sb_publishable_...`; public by design, reaches only what RLS allows (D6) |
| `SUPABASE_URL` | functions (the guard) | all | no | same value as `VITE_SUPABASE_URL` |
| `SUPABASE_PUBLISHABLE_KEY` | functions (the guard) | all | no | same value as `VITE_SUPABASE_PUBLISHABLE_KEY` |

**Superseded by D6, do not create:** `CONSOLE_PASSWORD_HASH` (scrypt hash of a console password) and `SESSION_SECRET` (cookie signing). Supabase Auth owns passwords and sessions now.

**Never set, in any context, under any name:** the Supabase secret key (`sb_secret_...`) or the legacy `service_role` key. A secret key bypasses RLS (D6), so a leak would hand over the `profiles` table and role changes. The Google client ID and secret live only in the Supabase dashboard, never in Netlify. Controls:
- `01-check-netlify-toml.ts` fails if `netlify.toml` contains `sb_secret_` or `service_role` (even in a comment), a JWT-looking value, `CONSOLE_PASSWORD_HASH` or `SESSION_SECRET`, or a secret-looking `VITE_` variable.
- The security-engineer secret scan on proposals already rejects `sb_secret_` (`docs/04-agent-console.md`); the same pattern should be in CI over the repo.
- The UI cannot be checked by code, so the deploy and rotation runbook (`docs/runbooks/`, netlify-engineer) has a manual step: list the site's variables and confirm only the names in the table above exist.

**Secret scanning and the public variables.** Netlify's Secrets Controller scans the repo and the build output for the values of variables marked secret, and "if the scanning process finds secret values, it fails the build" (https://docs.netlify.com/build/environment-variables/secrets-controller/, https://docs.netlify.com/manage/security/secret-scanning/). `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are inlined into the bundle on purpose, so marking them secret would break every build. Keep them plain. `SECRETS_SCAN_OMIT_KEYS` exists but is the wrong tool here: the values really are public.

**Free-plan impact of D6.** No new Netlify feature is needed and nothing needs Pro. There are four more plain variables, which the Free plan's lack of scopes does not affect because they are public. Per console request the guard adds one JWKS fetch (usually cached by jose in a warm instance, pending the security-engineer decision in ADR 0001) and one `profiles` read, both billed and limited on Supabase's side, with no extra Netlify function invocation. Rotating the publishable key is a Supabase setting plus a redeploy of the four variables.

**Deploy Previews and Supabase.** A Deploy Preview only works for sign-in if its origin is on Supabase's redirect allow-list; Netlify's header rules cannot differ per context, so the CSP already allows the Supabase origin there. **Whether previews get auth at all is pending a `security-engineer` decision** (the shared-rules question in `docs/plan/2026-12-13-supabase-auth.md`; the allow-list pattern `https://**--<site-name>.netlify.app/**` is only added if that is approved). Until then: Deploy Previews have no `GITHUB_TOKEN` and no console secrets, the four Supabase variables are set for all contexts so a preview builds, and sign-in on a preview is not promised. Playwright runs against the preview with Supabase and Google mocked (`page.route`), so it does not need a live redirect.

---

## 5. Netlify Blobs (state)

Key-value store available from functions without credentials (site ID and token are injected).

- `getStore(name)` for site-wide stores (proposals, jobs, counters); `getDeployStore(name)` for per-deploy data.
- `set`, `setJSON(key, value, { metadata, onlyIfMatch, onlyIfNew })`, `get(key, { type: "json", consistency })`, `list()`, `delete`.
- **Consistency:** default is **eventual**: new keys are visible globally at once, but **updates/deletes may take up to 60 s to reach all edge locations**. Use `consistency: "strong"` (per store or per read) for job status, proposal status and rate counters.
- `onlyIfMatch` (ETag) / `onlyIfNew` give optimistic concurrency: use them so two Approve clicks can't commit twice.
- Last write wins otherwise.
- **D6:** identity lives in Supabase, console state stays here (D1 as amended). Blobs never hold access or refresh tokens, roles, emails or any Supabase key. Records name people only by their Supabase user id (`sub`), and a stored id never grants access: every request still goes through the guard (ADR 0001).

Stores:

| Store | Key | Value |
| --- | --- | --- |
| ~~`sessions`~~ | — | **Superseded by D6:** Supabase holds sessions; don't create this store |
| `jobs` | job id | `{ agent, status, startedBy (Supabase user id), events[], messages, proposalIds, startedAt, updatedAt }`. `agent-job` trusts this record and `JOB_INVOKE_SECRET`, since it has no user token |
| `proposals` | proposal id | `{ agent, summary, files[], baseSha, status, createdBy, approvedBy (Supabase user ids), history[] }` |
| `counters` | `YYYY-MM-DD` / `user:<sub>:YYYY-MM-DD` | daily request budget, optional per-user counts. ~~`login:<ipHash>` failed logins~~ superseded by D6: login attempts go straight from the browser to Supabase Auth, so its rate limits are Supabase project settings (`docs/06-supabase-auth.md`) |

## 6. Deploy pipeline

1. Netlify site linked to `fcardenasfor/beachday`, **production branch `main`**, continuous deployment on push.
2. Every PR gets a **Deploy Preview** URL (functions are immutable per deploy, so a preview never changes production functions).
3. The Agent Console's Approve action commits to `main` through the GitHub API → Netlify sees the push → builds and deploys automatically. No build hook is needed for this path. (Build hooks, `POST https://api.netlify.com/build_hooks/<id>`, remain useful to force a rebuild without a commit.)
4. Rollback: Netlify's "Publish deploy" on a previous deploy, plus a revert commit on `main` so the next push does not redeploy the bad change. Env vars and Supabase settings are not part of a deploy: a rollback does not undo a changed variable, a Supabase redirect-URL change or a role change (the lead's SQL), so the runbook lists those separately.
5. Optionally subscribe a function to `deploySucceeded` to flip proposals from `committed` to `deployed`.
6. D6 checks on every deploy (CI, then once by hand on the Deploy Preview): `/auth/callback` and `/auth/reset` return the app shell with status 200 and `Cache-Control: no-cache`; the `Content-Security-Policy` header contains the project's Supabase origin; a call to any protected `/api/*` function without a token returns 401 and with a non-admin token 403; the Functions tab lists only the seven functions in section 3.
7. The build must never print env vars, and the four Supabase variables are the only auth variables it needs.

---

## 7. Plan features (decision D4: Netlify Free plan)

| Feature | Plan per docs |
| --- | --- |
| Functions, Blobs, rate limiting in code | All plans |
| Background functions | Credit-based plans (Free, Personal, Pro) and Enterprise |
| Env var scopes | Pro, Enterprise |
| Site password protection / basic auth via headers | Pro, Enterprise |

Decided: Beach Day stays on the **Free** plan for now ([decisions.md](decisions.md), D4). The design does not depend on Pro. D6 replaced the console password gate (which D4 had us implement in our own functions because site password protection needs Pro) with Supabase Auth plus a role check in every function (`04-agent-console.md`, ADR 0001). That still needs nothing from Netlify beyond Functions, Blobs, headers and redirects, all of which are on Free.

Free-plan usage to watch (netlify-engineer reports trends to the orchestrator): function invocations (each console call is one; the guard adds none), bandwidth, build minutes (the Approve-to-`main` flow triggers a production build for every approved proposal, D3), and Blobs operations. Supabase's own limits and plan are the lead's open item (decisions.md "Still open" 4) and are tracked by `supabase-auth-engineer`, not here.

---

## Sources

- Netlify Functions overview — https://docs.netlify.com/build/functions/overview/
- Get started with functions — https://docs.netlify.com/build/functions/get-started/
- Functions API reference (Context, waitUntil, streaming, Config, rateLimit) — https://docs.netlify.com/build/functions/api/
- Configuration for functions (default limits, memory, included_files) — https://docs.netlify.com/build/functions/configuration/
- Background Functions — https://docs.netlify.com/build/functions/background-functions/
- Lambda compatibility (older streaming limits) — https://docs.netlify.com/build/functions/lambda-compatibility/
- Environment variables overview — https://docs.netlify.com/build/environment-variables/overview/
- Netlify Blobs — https://docs.netlify.com/build/data-and-storage/netlify-blobs/
- Rate limiting — https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/
- Build hooks — https://docs.netlify.com/build/configure-builds/build-hooks/
- Deploy notifications — https://docs.netlify.com/deploy/deploy-notifications/
- Password protection — https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/
- Open-Meteo terms (per-IP limits, Netlify note) — https://open-meteo.com/en/terms
- Redirects and rewrites (rule order, `status`, `force`) — https://docs.netlify.com/manage/routing/redirects/overview/ (read 2026-12-13)
- Custom headers (`[[headers]]`, function responses excluded, no per-context headers) — https://docs.netlify.com/manage/routing/headers/ (read 2026-12-13)
- Secrets Controller and secret scanning (a found secret fails the build; `SECRETS_SCAN_OMIT_KEYS`) — https://docs.netlify.com/build/environment-variables/secrets-controller/ and https://docs.netlify.com/manage/security/secret-scanning/ (read 2026-12-13)
- Get started with functions (entry-file rule for subdirectories; no underscore rule stated) — https://docs.netlify.com/build/functions/get-started/ (read 2026-12-13)
- Supabase side of D6: [ADR 0001](adr/0001-role-lookup-profiles-vs-custom-claims.md), [ADR 0002](adr/0002-shared-function-code-in-lib.md), `docs/06-supabase-auth.md`, `knowledge/supabase-auth-engineer/docs/` (API keys, JWKS)
