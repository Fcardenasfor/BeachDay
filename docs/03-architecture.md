# 03 — Architecture: static Netlify site + Netlify Functions

Researched 2026-12-13 against Netlify's current docs (Functions overview, API reference, configuration, background functions, environment variables, Blobs, rate limiting, build hooks). Links at the end.

---

## 1. Shape of the system

```
                         ┌──────────────────────── Browser / installed PWA ─────────────────────────┐
                         │  Beach app (public)                 Agent Console (/console, gated)       │
                         │  - picks beach, renders verdicts    - lists agents, chat, proposals       │
                         │  - service worker (offline cache)   - Approve button                      │
                         └───────┬──────────────────────────────────────┬────────────────────────────┘
                                 │ HTTPS, no key                        │ HTTPS + HttpOnly session cookie
                                 ▼                                      ▼
            api.open-meteo.com / marine-api.open-meteo.com     Netlify Functions (/api/*)
                                                                ├─ auth-login / auth-logout
                                                                ├─ agents (list)
                                                                ├─ agent-chat (streaming)
                                                                ├─ jobs-start → agent-job (background, 15 min)
                                                                ├─ jobs-status
                                                                ├─ proposals (list / get / reject)
                                                                └─ proposals-approve ──► GitHub REST API
                                                                        │                      │ commit to main
                                                         Netlify Blobs  │                      ▼
                                              (sessions, jobs, proposals, rate counters)   Netlify CD
                                                                                          rebuild + deploy
                                                         Claude API ◄── agent-chat / agent-job
```

Everything user-facing is static files on Netlify's CDN. Server code exists **only** for the Agent Console, because that is the only part that needs secrets (Claude API key, GitHub token).

### Decision: call Open-Meteo from the browser

- Open-Meteo needs no key, so nothing is exposed (the API directory and Open-Meteo agree).
- Open-Meteo's terms rate-limit **per IP** and warn that apps on Netlify "might be rate-limited earlier than expected" because of shared egress IPs. Browser calls spread the load over users' own IPs.
- It removes a function invocation (and its cold start) from the main user path.

Alternative kept in reserve (if CORS, quotas or latency become a problem): a **Scheduled Function** (30 s limit) that fetches all ~10 beaches every hour (the API accepts comma-separated coordinates) and writes the JSON to Netlify Blobs; the app then reads `/api/forecast`. That is about 48 calls/day. Verify first how Open-Meteo counts multi-location calls against the quota.

---

## 2. Repository layout (proposed)

```
/
├─ index.html, console.html           # entry points (Vite)
├─ src/
│  ├─ app/                            # beach UI (vanilla TS or a small framework)
│  ├─ console/                        # Agent Console UI
│  ├─ scoring/                        # PURE functions + config (no DOM, no fetch) – shared & unit-tested
│  ├─ openmeteo/                      # typed client + zod schemas for responses
│  └─ sw.ts                           # service worker
├─ public/
│  ├─ manifest.webmanifest, icons/, screenshots/
│  └─ _headers                        # CSP, manifest content-type, cache rules
├─ data/beaches.json
├─ netlify/
│  └─ functions/
│     ├─ _lib/                        # auth, rate-limit, github, anthropic, paths allow-list, blobs helpers
│     ├─ auth-login.mts  auth-logout.mts
│     ├─ agents.mts
│     ├─ agent-chat.mts
│     ├─ jobs-start.mts  agent-job.mts (background)  jobs-status.mts
│     └─ proposals.mts   proposals-approve.mts
├─ scripts/build-agents.mjs           # parses .claude/agents/*.md → generated agents.json for functions
├─ .claude/agents/*.md                # the agent team (also used by Claude Code)
├─ tests/ (unit, functions, e2e)
├─ docs/
└─ netlify.toml
```

Tooling recommendation: **Vite + TypeScript**, no heavy framework (Preact is fine if a team member prefers components). Netlify's docs recommend `@netlify/vite-plugin` so functions, Blobs and environment variables behave locally as in production; the Netlify CLI (`netlify dev`) is the fallback.

### `netlify.toml` sketch

```toml
[build]
  command = "node scripts/build-agents.mjs && npm run build"
  publish = "dist"

[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
  included_files = ["netlify/functions/_generated/agents.json"]

[[headers]]
  for = "/manifest.webmanifest"
  [headers.values]
    Content-Type = "application/manifest+json"

[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'self'"
    Referrer-Policy = "strict-origin-when-cross-origin"
    X-Content-Type-Options = "nosniff"
```

Netlify's file-based configuration supports `included_files` to bundle extra files with functions; a generated JSON module imported by the function also works and is simpler.

---

## 3. Netlify Functions: the facts that constrain the design

Modern Netlify Functions are files in `netlify/functions/` with a default export `(req: Request, context: Context) => Response` and an exported `config` (path, method, rateLimit, background...). TypeScript files (`.mts`) need no extra tooling.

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
| Synchronous | default | login, agent list, proposal list/approve, job status |
| **Streaming** | return `new Response(readableStream, { headers: { "content-type": "text/event-stream" } })` | agent chat (tokens appear as they are generated) |
| **Background** | `config.background = true` (or `-background` filename suffix) | long agent jobs; client gets an immediate empty **202**; no streaming; **retried after 1 min and again 2 min later on error** → must be idempotent |
| Scheduled | `config.schedule` (cron) | optional forecast cache, Blobs cleanup |
| Event handlers | export object with e.g. `deploySucceeded(event)` | mark an approved proposal as "deployed" |

`context` gives `ip` (for rate limiting/logging), `geo`, `requestId`, and `waitUntil(promise)` (finish work after the response, but still within the function's execution limit, so not a substitute for background functions).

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

- Set them in the **Netlify UI / CLI / API**, not in `netlify.toml` (the docs recommend this to keep sensitive values out of the repository; `netlify.toml` values also override UI values).
- Mark them **"Contains secret values"** (Secrets Controller).
- Restrict **scope to Functions** (scopes are a Pro/Enterprise feature). **Beach Day is on the Free plan (D4)**, so scopes are not available: secrets are also visible to the build. The build must never print or embed them.
- Use different values per **deploy context** if Deploy Previews should use a separate low-budget Claude key or no GitHub token at all (recommended: Deploy Previews get **no** `GITHUB_TOKEN`, so preview builds can never commit).
- Values ≤ 5,000 characters; keys alphanumeric + underscore, starting with a letter.
- Never prefix a secret with `VITE_` (Vite inlines `VITE_*` variables into the browser bundle).

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Claude API (read automatically by `@anthropic-ai/sdk`) |
| `GITHUB_TOKEN` | fine-grained PAT, `fcardenasfor/beachday` only, Contents read/write |
| `GITHUB_REPO` | `fcardenasfor/beachday` |
| `GITHUB_BRANCH` | `main` |
| `CONSOLE_PASSWORD_HASH` | scrypt hash of the console password (never the password itself) |
| `SESSION_SECRET` | 32+ random bytes for signing session cookies |
| `JOB_INVOKE_SECRET` | shared secret so only our own functions can trigger the background job |
| `DAILY_REQUEST_BUDGET` | e.g. `200`, app-level cap on Claude calls per day |

---

## 5. Netlify Blobs (state)

Key-value store available from functions without credentials (site ID and token are injected).

- `getStore(name)` for site-wide stores (sessions, proposals, jobs, counters); `getDeployStore(name)` for per-deploy data.
- `set`, `setJSON(key, value, { metadata, onlyIfMatch, onlyIfNew })`, `get(key, { type: "json", consistency })`, `list()`, `delete`.
- **Consistency:** default is **eventual**: new keys are visible globally at once, but **updates/deletes may take up to 60 s to reach all edge locations**. Use `consistency: "strong"` (per store or per read) for job status, proposal status and rate counters.
- `onlyIfMatch` (ETag) / `onlyIfNew` give optimistic concurrency: use them so two Approve clicks can't commit twice.
- Last write wins otherwise.

Stores:

| Store | Key | Value |
| --- | --- | --- |
| `sessions` | session id | `{ createdAt, expiresAt, ipHash }` (or use stateless signed cookies and skip this) |
| `jobs` | job id | `{ agent, status, events[], messages, proposalIds, startedAt, updatedAt }` |
| `proposals` | proposal id | `{ agent, summary, files[], baseSha, status, history[] }` |
| `counters` | `YYYY-MM-DD` / `login:<ipHash>` | request counts, failed logins |

---

## 6. Deploy pipeline

1. Netlify site linked to `fcardenasfor/beachday`, **production branch `main`**, continuous deployment on push.
2. Every PR gets a **Deploy Preview** URL (functions are immutable per deploy, so a preview never changes production functions).
3. The Agent Console's Approve action commits to `main` through the GitHub API → Netlify sees the push → builds and deploys automatically. No build hook is needed for this path. (Build hooks, `POST https://api.netlify.com/build_hooks/<id>`, remain useful to force a rebuild without a commit.)
4. Rollback: Netlify's "Publish deploy" on a previous deploy, or a revert commit.
5. Optionally subscribe a function to `deploySucceeded` to flip proposals from `committed` to `deployed`.

---

## 7. Plan features (decision D4: Netlify Free plan)

| Feature | Plan per docs |
| --- | --- |
| Functions, Blobs, rate limiting in code | All plans |
| Background functions | Credit-based plans (Free, Personal, Pro) and Enterprise |
| Env var scopes | Pro, Enterprise |
| Site password protection / basic auth via headers | Pro, Enterprise |

Decided: Beach Day stays on the **Free** plan for now ([decisions.md](decisions.md), D4). The design does not depend on Pro: the console password gate is implemented in our functions (see `04-agent-console.md`).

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
