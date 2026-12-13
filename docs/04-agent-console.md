# 04 — Agent Console: design, security and long-running jobs

**Goal:** a page inside the deployed app (`/console`) that

1. lists every agent defined in `.claude/agents/` with its **name, model and personality**;
2. lets the owner **chat** with any agent, where the Claude API is called **only from a Netlify Function** using a key in an environment variable;
3. lets an agent **propose code changes**, which are committed to GitHub **only after the owner clicks Approve**; the commit triggers a Netlify redeploy.

Researched 2026-12-13 against the Claude API docs (models, Messages, tool use, streaming), Claude Code's subagent docs, GitHub REST docs (contents, Git trees, fine-grained PATs) and Netlify docs. Links at the end.

---

## 1. Agent definitions (`.claude/agents/*.md`)

Claude Code subagents are Markdown files with YAML frontmatter; the body is the agent's system prompt.

```markdown
---
name: scoring-scientist
description: Owns the beach-day scoring model and its thresholds. Use for any change to src/scoring.
model: sonnet
tools: Read, Grep, Glob, Edit
color: cyan
personality: Careful, cites sources, explains trade-offs in plain language, a bit nerdy about waves.
---
You are the Beach Day scoring scientist. ...
```

Facts from the Claude Code docs:
- **Only `name` and `description` are required.** Other supported fields include `tools`, `disallowedTools`, `model`, `permissionMode`, `mcpServers`, `hooks`, `maxTurns`, `skills`, `color`, ...
- `model` accepts `sonnet`, `opus`, `haiku`, `fable`, a full model ID such as `claude-opus-5-5`, or `inherit`; omitted → Claude Code chooses.
- Claude Code **skips** files with no `name`, a `name` with `:` or a leading `-` or > 256 chars, a missing `description`, an opening `---` not on line 1, or YAML that doesn't parse. `claude plugin validate .claude/agents` checks a directory.

**Personality:** there is no built-in `personality` field. Proposal: add a one-line custom `personality:` key (shown in the console) and keep the full persona in the body. Run `claude plugin validate .claude/agents` after adding it to be sure Claude Code still loads the files; if it objects, move the line into the body under a `## Personality` heading and parse that instead.

### Loading agents in production

Functions can't read the repo at runtime unless files are bundled. At build time, `scripts/build-agents.mjs`:
1. reads `.claude/agents/*.md`, parses frontmatter (e.g. `gray-matter`), applies the same validity rules as Claude Code;
2. writes `netlify/functions/_generated/agents.json` with `{ name, description, model, apiModel, personality, color, systemPrompt }`;
3. fails the build on invalid files.

The `GET /api/agents` endpoint returns everything **except** `systemPrompt`.

### Model mapping (server-side allow-list)

| Frontmatter `model` | Claude API model ID | Notes |
| --- | --- | --- |
| `opus`, omitted, `inherit` | `claude-opus-5-5` | default; $4 / $20 per MTok; default effort `medium` |
| `sonnet` | `claude-sonnet-5-5` | $2 / $10; fast |
| `haiku` | `claude-haiku-5-5` | cheapest, for simple helpers |
| `fable` | `claude-fable-5-2` | most capable, $8 / $40; only if explicitly chosen |
| a full ID in the allow-list | itself | reject unknown IDs at build time |

(Prices and IDs from the Claude Models overview, 2026-12-13. All four have 1M-token context and 128K max output; use the Models API, `GET /v1/models`, to check live capabilities.)

---

## 2. Chat

### Flow

```
Console UI ──POST /api/agent-chat { agent, messages[] }──► agent-chat.mts (streaming)
                                                           ├─ verify session cookie + Origin
                                                           ├─ rate limit + daily budget
                                                           ├─ look up agent in agents.json
                                                           ├─ client.messages.stream(...) with tools
                                                           └─ re-emit text deltas as SSE to the browser
```

- Keep conversation history in the browser (`sessionStorage`) and send it with each turn; cap it (e.g. last 30 messages or ~50K tokens). Or store it in Blobs keyed by conversation id if it must survive devices.
- Streaming function limit is **60 s**. Chat turns must finish within it: set `output_config.effort` to `"low"` or `"medium"` for chat, cap `max_tokens` (e.g. 4,000), and allow at most ~3 tool round-trips per turn. Anything bigger becomes a **job** (§5).
- The system prompt = agent body + a fixed console preamble (what tools exist, that changes are only proposals, the repo's allow-list). Put stable content first and mark it with `cache_control` so repeated turns hit the prompt cache.

### Claude API usage (TypeScript SDK, `@anthropic-ai/sdk`)

Key facts from the docs and current API behaviour:
- Everything goes through `POST /v1/messages`; the SDK reads `ANTHROPIC_API_KEY` from the environment.
- Current models think **adaptively**; on `claude-opus-5-5` thinking can't be disabled. Control depth and cost with `output_config: { effort: "low" | "medium" | "high" | "xhigh" | "max" }`.
- Streaming is server-sent events: `message_start`, `content_block_start`, `content_block_delta` (`text_delta`, `input_json_delta`, `thinking_delta`), `content_block_stop`, `message_delta`, `message_stop`, plus `ping` and possible `error` events (e.g. `overloaded_error`). The SDK turns an `error` event into a thrown error.
- **Tool use:** define client tools with a JSON schema and `strict: true` (guarantees inputs match the schema). On Opus 5.5 / Sonnet 5.5, forced `tool_choice` (`any` / `tool`) returns 400: use `auto` and steer with the prompt.
- When streaming with client tools, set `eager_input_streaming: true` on tools with large inputs (file contents) and **validate** the parsed input yourself before acting on it.
- Check `stop_reason` before using content: `end_turn`, `tool_use`, `max_tokens`, `pause_turn`, `refusal`. On `refusal`, show a friendly message. The API also offers server-side fallbacks (beta `server-side-fallback-2026-07-01`, `fallbacks: "default"`) that retry a refused request on another model; consider enabling it.
- The SDK retries transient errors twice by default; don't wrap it in your own retry loop.
- Never use assistant-message prefill (rejected on current models).

Sketch of the streaming function (manual tool loop, because tools run on our server and change proposals must be intercepted):

```ts
// netlify/functions/agent-chat.mts
import Anthropic from "@anthropic-ai/sdk";
import type { Config, Context } from "@netlify/functions";
import { requireSession, checkBudget } from "./_lib/guard.mjs";
import { getAgent } from "./_lib/agents.mjs";
import { TOOLS, runTool } from "./_lib/tools.mjs"; // read_file, list_files, propose_change

const client = new Anthropic(); // ANTHROPIC_API_KEY from env

export default async (req: Request, context: Context) => {
  await requireSession(req);                 // throws 401/403 Response
  await checkBudget(context.ip);             // throws 429 Response
  const { agent: name, messages } = await req.json();
  const agent = getAgent(name);              // 404 if unknown

  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(ctrl) {
      const send = (event: string, data: unknown) =>
        ctrl.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      const history = [...messages];
      const deadline = Date.now() + 50_000;  // stay under the 60 s limit
      try {
        for (let step = 0; step < 4 && Date.now() < deadline; step++) {
          const stream = client.messages.stream({
            model: agent.apiModel,
            max_tokens: 4000,
            output_config: { effort: "low" },
            system: [{ type: "text", text: agent.systemPrompt, cache_control: { type: "ephemeral" } }],
            tools: TOOLS,
            messages: history,
          });
          stream.on("text", (t) => send("text", t));
          const msg = await stream.finalMessage();
          history.push({ role: "assistant", content: msg.content });
          if (msg.stop_reason === "refusal") { send("error", "The agent declined this request."); break; }
          if (msg.stop_reason !== "tool_use") break;
          const results = [];
          for (const block of msg.content) {
            if (block.type !== "tool_use") continue;
            const out = await runTool(agent, block.name, block.input); // validates input; propose_change only SAVES a proposal
            if (out.proposalId) send("proposal", out.proposalId);
            results.push({ type: "tool_result", tool_use_id: block.id, content: out.text, is_error: out.isError });
          }
          history.push({ role: "user", content: results }); // all results in ONE user message
        }
        send("done", { messages: history });
      } catch (err) {
        send("error", "Agent error, please retry."); // log details server-side only
      } finally {
        ctrl.close();
      }
    },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } });
};

export const config: Config = {
  path: "/api/agent-chat",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
```

Treat this as a sketch: check SDK method names against the installed `@anthropic-ai/sdk` version and the Claude API docs when implementing.

### Agent tools (the whole tool surface)

| Tool | Input (strict schema) | What our server does |
| --- | --- | --- |
| `list_files` | `{ dir: string }` | Lists allow-listed paths via GitHub `GET /repos/{owner}/{repo}/git/trees/{branch}?recursive=1`, filtered by the allow-list. |
| `read_file` | `{ path: string }` | Validates path, reads via `GET /repos/{owner}/{repo}/contents/{path}?ref=main` (Contents read), returns text (≤ 1 MB, per the contents API limits). |
| `propose_change` | `{ title, summary, files: [{ path, action: "create" \| "update" \| "delete", content? }] }` | Validates everything (§4.4), records the current `main` commit SHA as `baseSha`, saves a **pending** proposal in Blobs, returns "Proposal #id saved. A human must approve it." **Never commits.** |

No shell, no network fetch, no write tool. The only way code reaches GitHub is the Approve endpoint, which a human triggers.

---

## 3. Proposals and the Approve flow

```
agent ──propose_change──► proposals store: status=pending (diff, baseSha)
owner opens proposal in console → sees full unified diff per file (rendered client-side)
owner clicks Approve (confirmation dialog: lists files + commit message)
   └─POST /api/proposals/:id/approve  (session cookie + Origin check + CSRF token)
        ├─ re-load proposal (strong consistency); must be pending (onlyIfMatch ETag → no double commit)
        ├─ re-validate paths/content (never trust the stored copy blindly)
        ├─ GET ref heads/main → if head ≠ baseSha, check that none of the proposal's files changed since baseSha;
        │      if they did → status=stale, ask the agent to re-propose
        ├─ commit via Git Data API (atomic, multi-file):
        │      POST /git/trees   { base_tree: <head tree>, tree: [{ path, mode:"100644", type:"blob", content } | { path, sha:null } for deletes] }
        │      POST /git/commits { message, tree, parents:[head] }
        │      PATCH /git/refs/heads/main { sha: <new commit>, force: false }
        ├─ status=committed, store commit SHA + who/when
        └─ Netlify continuous deployment builds & deploys main
```

Why the Git Data API rather than "create or update file contents" (`PUT /repos/{owner}/{repo}/contents/{path}`):
- One commit for many files (the contents API is one file per commit).
- The contents API requires the file's current blob `sha` to update, and GitHub warns that using it in parallel with delete "will conflict" and must be serial; it returns `409` on conflicts.
- `force: false` on the ref update makes the commit fail if `main` moved, instead of overwriting someone's work.

For a single-file proposal the contents API is fine (send `message`, base64 `content`, `sha`, `branch`, and optionally `committer`).

Commit message convention: `agent(<name>): <title>` + body with the proposal id and summary, e.g.

```
agent(scoring-scientist): lower gust gate to 30 mph

Proposal: p_01J... approved in Agent Console
```

**Decision D3 ([decisions.md](decisions.md)): Approve commits straight to `main`.** The variant below is kept only as a documented fallback.

**PR variant (fallback, not in use):** commit to a branch `agent/<proposal-id>` and open a PR (fine-grained permission "Pull requests: write"); Netlify builds a **Deploy Preview**; Approve then merges. This adds a preview check before production, at the cost of one more permission.

---

## 4. Security

Owner: `security-engineer`. The full threat model, decisions and runbooks are in [security/threat-model.md](security/threat-model.md) ("TM" below). Decision D6 (Supabase Auth + `super_admin`) replaced the console password gate on 2026-12-13.

### 4.1 Threat model (what we defend against)

| Threat | Control |
| --- | --- |
| Stolen `super_admin` session: XSS reads the tokens supabase-js keeps in `localStorage`, a phished password, or a device left signed in. The attacker uses it to Approve malicious code to `main` | Strict CSP with no inline or third-party script, and escaped chat output (§4.5). Human diff review. Deny list (§4.4). 1 h access tokens with refresh-token reuse detection. **Kill switch:** demote the role in SQL, which takes effect on the next request (TM §9) |
| Role escalation: a user updates `profiles.role`, sets `user_metadata.role`, or forges a claim | RLS: select own row only, no client insert, update or delete. Rows come only from the `security definer` trigger. The role is never read from metadata or claims. The guard reads `profiles` on **every** request (§4.2) |
| Forged or confused token (`alg: none`, HS256 via a leaked legacy secret, wrong `iss`/`aud`, a key in the header) | jose `jwtVerify`: ES256/RS256 only, `iss`, `aud = authenticated`, `exp`, `sub`. The JWKS URL comes only from `SUPABASE_URL`. The legacy JWT secret is revoked at set-up |
| Supabase secret key or legacy `service_role` key leaks (it bypasses RLS, so anyone holding it can self-promote) | Never created or configured anywhere (D6). The guard refuses any non-publishable key. The secret scan covers `sb_secret_` and JWTs. Legacy keys are deactivated at set-up |
| Misconfigured redirect allow-list or open redirect: the attacker starts a Google or reset flow with their own PKCE verifier and receives the code | Only the exact production `/auth/callback` and `/auth/reset` plus `localhost`. **No deploy-preview patterns**: Supabase's `**--<site>.netlify.app/**` matches any host (TM §4 S1). No `?next=` redirector in the app |
| Google account or mailbox takeover (Supabase links identities by email) | The lead uses 2-step verification on Google and on the mailbox, plus a 15+ character password-manager password. TOTP MFA for `super_admin` is recommended (open, lead) |
| Email enumeration in sign-up, sign-in or reset | Neutral copy (Wren). Supabase responses already obfuscate |
| Stranger or ordinary `user` runs up the Claude bill or pushes code | The auth gate on **every** `/api/*` function (401/403), rate limits, daily budget |
| Leaked GitHub token | Fine-grained PAT scoped to one repo, Contents only, with an expiry, kept only in Netlify env (§4.3) |
| Agent, or prompt-injected text in a repo file, tries to change security code, auth, RLS, workflows or dependencies | Path allow-list and deny list enforced server-side at propose **and** at approve. Human reviews the diff |
| Secret written into the repo by an agent | Secret-pattern scan on proposed content |
| CSRF | Bearer tokens are never attached automatically and functions send no CORS headers, so there's no ambient credential. The `Origin` check stays as defence in depth |
| Secrets reaching the browser | Keys only in function env. Never echoed. No `VITE_` secrets. Generic error messages |

### 4.2 Auth gate (D6)

Every protected function (`agents`, `agent-chat`, `proposals`, `approve`, `jobs-start`, `jobs-status`) calls the shared guard first, on **every request**:
- Location: `netlify/functions/_lib/auth/guard.mts` (owner `supabase-auth-engineer`, reviewer `security-engineer`, ADR 0002).
- Reference implementation and tests: `knowledge/supabase-auth-engineer/examples/02-auth-guard/`.
- Cache and Origin behaviour: `knowledge/security-engineer/examples/04-jwks-cache-and-role.test.ts`.

The guard runs these steps in order:
1. **State-changing endpoints:**
   - POST only.
   - `Sec-Fetch-Site`, if present, must be `same-origin`.
   - `Origin` must equal the site origin exactly. A missing `Origin` is refused.
   - Failure gives **403**, before any token work.
2. **Token:**
   - `Authorization: Bearer <access token>`.
   - Verified with jose against `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` (asymmetric keys).
   - Options: `issuer = <SUPABASE_URL>/auth/v1`, `audience = authenticated`, `algorithms = ES256/RS256`, `exp` and `sub` required.
   - Then `role = authenticated` and `sub` must be a UUID.
   - Missing or invalid token: **401** with `WWW-Authenticate: Bearer`.
3. **Role:**
   - Read `public.profiles.role` with a supabase-js client built from `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, plus the caller's token. RLS returns only the caller's row.
   - Any role other than `super_admin`, or no row: **403**.
4. **Fail closed:**
   - One attempt, no retries.
   - Data API 401: 401. Other upstream errors, or a JWKS fetch failure: **503** `auth_unavailable`. Never a pass.
5. **Responses and logging:**
   - Body is `{ "error": "unauthorized" | "forbidden" | "auth_unavailable" }` with `Cache-Control: no-store`. No CORS headers.
   - Never log or echo the token or its claims (they include `email`). Log `sub` only.
6. **Caching (approved by `security-engineer`, TM §4 Q1):**
   - Only the project's **public** signing keys are cached: one module-scope jose `createRemoteJWKSet` with `cacheMaxAge` 10 min, `cooldownDuration` 30 s and `timeoutDuration` 5 s.
   - No persisted key cache, and no JWKS URL taken from the token.
   - **Tokens, roles and guard results are never cached.** A demotion applies on the next request.
7. **Approve** runs the same guard. The commit message records the approver's Supabase user id (`sub`), never the email.

Background function `agent-job`:
- It has no user token. It trusts only `JOB_INVOKE_SECRET` (timing-safe compare) and the Blobs record written by the guarded `jobs-start` (single-use `queued` → `running` transition).
- It can only propose. Continuing a job needs a new guarded request. A guarded cancel flag is checked before each step.
- This is a bounded exception to "every function, every request" (TM §4, ADR 0001), pending the lead's acknowledgement.

**CSRF with bearer tokens:**
- There are no cookies, so the browser sends no ambient credential. A cross-site page can't set `Authorization` without a CORS preflight that our functions never approve.
- The CSRF-token header is therefore superseded. The `Origin` check stays as defence in depth (D6).
- The remaining CSRF-like risk is login CSRF through the auth redirect, which the redirect allow-list controls (§4.1).

**Token storage trade-off (accepted, TM §4 Q3):**
- supabase-js keeps the session (access and refresh token) in `localStorage`, which an XSS payload can read. HttpOnly cookies would need our own server-side auth, which D1/D6 rule out.
- `sessionStorage` or memory storage would only cost the installed PWA its sign-in. They wouldn't stop an XSS payload from using the live token.
- The mitigation is preventing XSS:
  - the strict CSP (§4.5)
  - no third-party script
  - escaped and sanitised chat rendering
  - 1 h access tokens
  - refresh-token reuse detection left on

**Log out:**
- "Log Out" is `signOut({ scope: "local" })`. "Log Out Everywhere" is `scope: "global"`.
- Neither revokes an issued access token before `exp` (≤ 1 h). For a suspected compromise, use the kill switch, not Log Out.

**Supabase project settings with security impact** (runbook `docs/06-supabase-auth.md`):
- Email confirmation on.
- PKCE flow.
- Redirect allow-list as in §4.1.
- Legacy `anon` and `service_role` keys deactivated, and the legacy JWT secret revoked, after ES256 is active.
- Default 1 h token expiry.
- Leaked-password protection is Pro-only, so it's an accepted risk on Free (TM §4).
- The first `super_admin` is promoted **by user id** after the checks in TM §8.

#### Superseded by D6: the password gate (kept for history, do not build)

> Replaced on 2026-12-13 by the auth gate above. `CONSOLE_PASSWORD_HASH`, `SESSION_SECRET`, `auth-login`/`auth-logout`, the `bd_session` cookie, the CSRF token and the login lockout are **not built**.

- One owner password. Store only `CONSOLE_PASSWORD_HASH` (Node `crypto.scrypt` with a random salt, e.g. `scrypt$N$salt$hash`) in Netlify env.
- `POST /api/auth/login` → verify with `crypto.timingSafeEqual` → set cookie `bd_session=<id>.<expiry>.<HMAC-SHA256(SESSION_SECRET)>` with `HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=43200`.
- Every protected function verifies the HMAC and expiry first (shared `_lib/guard`), returns 401 otherwise.
- Login rate limit: Netlify `rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip","domain"] }` plus a Blobs counter (e.g. 10 failures/hour per IP hash → 1 h lockout).
- Allow paste and password managers in the login field (WCAG 2.2 SC 3.3.8 Accessible Authentication).
- Netlify's site password protection is Pro-only and is **not used** (Free plan, D4). The function-level gate above is the only gate.
- Later upgrade: real identity (e.g. Netlify Identity or an OAuth provider) if more than one person approves. *(This upgrade happened: D6.)*
- Old threat-table rows: CSRF via the owner's cookie (`SameSite=Strict` + `Origin` + per-session CSRF token); password brute force (login rate limit + Blobs lockout + scrypt).

### 4.3 GitHub fine-grained personal access token

From GitHub's docs: fine-grained PATs are limited to **one owner**, can be limited to **specific repositories**, carry **specific permissions**, and the endpoints we use list the permission they need ("Contents" read for reading contents/trees; "Contents" **write** for creating trees, commits, refs and file contents). Editing `.github/workflows` would additionally need "Workflows" write, which we deliberately **do not** grant.

Create it at GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens**:

| Setting | Value |
| --- | --- |
| Resource owner | `fcardenasfor` |
| Repository access | **Only select repositories → `beachday`** |
| Permissions | **Contents: Read and write** (Metadata: read is added automatically). Nothing else (D3/D5: no Pull requests, no Workflows). |
| Expiration | Set one (e.g. 90 days) and put a calendar reminder to rotate; GitHub also removes tokens unused for a year. |

Notes: a PAT acts as the user who created it and stops working if that user loses access; GitHub suggests a **GitHub App** for long-lived integrations (scoped installation tokens, commits attributed to the app). Plan to move there if the project outgrows a single owner. If `main` gets branch protection requiring PRs, direct commits will fail; use the PR variant.

**Decision D5:** a fine-grained PAT is the chosen mechanism (not a GitHub App). Store it only as `GITHUB_TOKEN` in Netlify, marked secret, set for the **production context only**. Functions scope would be better but needs Pro, and the site is on Free (D4).

### 4.4 Path allow-list and content checks

Enforced in `_lib/paths` for `read_file`, `list_files` and `propose_change`, and again at approve:

```ts
const ALLOW = ["src/app/**", "src/console/**", "src/scoring/**", "src/openmeteo/**",
               "public/icons/**", "public/screenshots/**", "data/beaches.json",
               "docs/**", "tests/**", "index.html", "console.html"];
const DENY  = ["netlify/**", "netlify.toml", "public/_headers", "public/_redirects",
               ".claude/**", ".github/**", "scripts/**", "package.json", "package-lock.json",
               "supabase/**", "src/auth/**",          // D6: auth, RLS and the role model are human-approved only
               "**/.env*", "**/*.pem", "**/*.key"];
```

Rules:
- Normalise first: reject absolute paths, `..` segments, backslashes, NUL bytes, URL-encoding tricks, leading `/`, and case-insensitive collisions with denied paths.
- Deny wins over allow. Agents can never edit the console's own security code, the build config, CSP headers, their own definitions, CI workflows or dependencies (supply-chain risk), the Supabase migrations and RLS (`supabase/**`) or the browser auth client (`src/auth/**`). `netlify/**` also covers the auth guard in `netlify/functions/_lib/auth/**` (ADR 0002). The console's Approve skips the team review those paths need, so they change only in reviewed Claude Code sessions (TM §4 Q6). This is a bar for subtle auth changes, not a full barrier: any `src/**` code runs in the same origin, so the human diff review and the CSP remain the controls there.
- Limits: ≤ 10 files per proposal, ≤ 200 KB per file, UTF-8 text only, file mode always `100644` (no executables, symlinks or submodules).
- Secret scan: reject content matching key patterns: `sk-ant-`, `github_pat_`, `ghp_` (and `gho_`/`ghu_`/`ghs_`/`ghr_`), `sb_secret_`, `-----BEGIN .* PRIVATE KEY-----`, `AKIA…`, **any JWT** (a legacy Supabase `anon`/`service_role` key or a user access token), and high-entropy values assigned to secret-looking names. `sb_publishable_` is public and allowed. Worked example: `knowledge/security-engineer/examples/03-path-allowlist.test.ts`.
- Changes to `docs/**` and `tests/**` could still mislead; the human diff review is the final control.

### 4.5 No secrets in the browser

- The browser holds only the public Supabase project URL and **publishable key** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `sb_publishable_...`). They are public by design and reach only what RLS allows. It also holds the user's own Supabase session (§4.2, trade-off recorded).
- The Supabase **secret key (`sb_secret_...`) and the legacy `service_role` key never exist in Netlify env**, in any context. They are also absent from the build, the functions and the repo. Functions use `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` only, and the guard refuses any other key at start-up. The Google OAuth client secret lives only in the Supabase dashboard.
- Functions never return env values, raw upstream errors, tokens, claims or system prompts.
- CSP on every page:
  - `script-src 'self'` (no inline, no `eval`, no third-party script)
  - `connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com https://<project-ref>.supabase.co`
  - `img-src 'self' data:`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`

  Injected scripts can't load, and data can't be sent to other hosts (see `03-architecture.md`, TM §5). This is the mitigation for `localStorage` token storage.
- The service worker never caches `/api/**`, Supabase responses, `/auth/callback` or `/auth/reset`.
- Netlify Deploy Previews:
  - no `GITHUB_TOKEN`; optionally a separate low-limit Claude key, or none
  - **no Supabase auth**: the preview origins are not in the redirect allow-list (TM §4 S1)

### 4.6 Rate limits and spend control

| Layer | Limit (starting values) |
| --- | --- |
| Netlify `rateLimit` per function per IP | chat 10/min; job start 3/10 min; approve 5/min. (The login limit is superseded by D6: Supabase Auth rate-limits sign-in, sign-up and reset itself) |
| Daily budget counter in Blobs (strong consistency) | e.g. 200 Claude requests/day and a token ceiling summed from `usage` |
| Per request | `max_tokens` cap; `effort` low for chat; max tool steps; job iteration cap and wall-clock cap |
| Anthropic side | set a spend limit for the API key's workspace in the Claude Console |
| Open-Meteo | stays in the browser; not affected |

Log every Claude call (agent, model, input/output/cache tokens from `usage`, duration) to the function log; never log message contents containing secrets.

---

## 5. Long agent jobs within Netlify's time limits

| Mechanism | Limit | Fit |
| --- | --- | --- |
| Synchronous function | 60 s | short API calls |
| Streaming function | 60 s, 20 MB | chat turns |
| `context.waitUntil()` | still bounded by the function's limit | logging/analytics after response |
| Scheduled function | 30 s | housekeeping |
| **Background function** | **15 min**, immediate 202, no streaming, 256 KB payload, **auto-retry after 1 and 2 min on error** | multi-step agent work |

### Job pattern

```
POST /api/jobs { agent, task }            (sync, gated)
   ├─ create job in Blobs: { id, status:"queued", events:[] }  (onlyIfNew)
   ├─ fetch(`${process.env.URL}/api/agent-job`, { method:"POST", headers:{ "x-job-secret": JOB_INVOKE_SECRET }, body:{ id } })
   └─ return { id }
agent-job (background: true)
   ├─ verify x-job-secret; load job (strong); if status is running/done → exit (idempotent on retries)
   ├─ status=running; loop: client.messages.stream(...).finalMessage() → run tools → append events
   │     write progress to Blobs after every step (status, short event text, token usage)
   ├─ stop conditions: end_turn, iteration cap (e.g. 25), token budget, or ~13 min wall clock
   │     → save messages so the owner can click "Continue" (starts a new background run from saved state)
   └─ status=done | needs_continue | failed (+ proposal ids)
Console UI polls GET /api/jobs/:id every 2–3 s (strong-consistency read), or opens a streaming
   status function that tails Blobs for ≤ 50 s and reconnects.
```

Details:
- Pass only the job id in the background request (payload limit 256 KB); load everything else from Blobs.
- Because Netlify retries a failed background invocation, every step must be safe to repeat: check the stored step counter before calling Claude again; proposals are created with `onlyIfNew` on a deterministic key (`<jobId>-<step>`).
- Use streaming + `finalMessage()` for each Claude call inside the job, so long generations don't hit HTTP timeouts.
- Use higher effort (`"high"`) in jobs than in chat. Optionally a task budget (beta) so the model paces itself.
- Blobs updates can take up to 60 s to propagate at the edge under eventual consistency: always read job state with `consistency: "strong"`.

**Alternative worth evaluating later:** Claude **Managed Agents** (beta), where Anthropic hosts the agent loop and a sandbox per session and streams events, so we would not run the loop inside a 15-minute function. It bills session runtime on top of tokens and keeps session history until deleted. Even then, the GitHub commit must stay in our Approve function; the hosted agent would only produce proposals.

---

## 6. Console UI outline

- **Agents**: cards with name, model badge (e.g. "Sonnet 5.5"), personality line, description, colour.
- **Chat**: per-agent thread; streamed text appears progressively; proposals appear as cards inline.
- **Proposals**: list (pending / approved / committed / deployed / rejected / stale); detail view with per-file unified diff, summary, agent, base commit; **Approve** and **Reject** buttons; Approve opens a confirm dialog.
- **Jobs**: status, progress events, Continue/Cancel.
- Accessibility notes for streaming text and dialogs are in `05-testing-accessibility.md`.

---

## 7. Build order (suggested)

1. `build-agents.mjs` + `GET /api/agents` + console list page (no secrets needed).
2. Password gate (`auth-login`, guard, cookie) + tests.
3. Chat without tools (streaming) → add `read_file`/`list_files`.
4. `propose_change` + proposals store + diff view.
5. Approve → Git Data API commit (first against a throwaway branch, then `main`).
6. Jobs (background) + polling.
7. Budgets, logging, deploy-succeeded hook.

---

## Sources

- Claude Models overview (IDs, prices, effort defaults, context) — https://platform.claude.com/docs/en/about-claude/models/overview
- Claude Messages API reference — https://platform.claude.com/docs/en/api/messages/create
- Claude tool use overview — https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- Claude streaming — https://platform.claude.com/docs/en/build-with-claude/streaming
- Claude prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Claude effort parameter — https://platform.claude.com/docs/en/build-with-claude/effort
- Claude Code subagents (file format, fields, model values, validation) — https://code.claude.com/docs/en/sub-agents
- GitHub REST: repository contents — https://docs.github.com/en/rest/repos/contents
- GitHub REST: Git trees — https://docs.github.com/en/rest/git/trees ; commits — https://docs.github.com/en/rest/git/commits ; refs — https://docs.github.com/en/rest/git/refs
- GitHub: managing personal access tokens (fine-grained) — https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- Netlify Functions API (streaming, rateLimit, context) — https://docs.netlify.com/build/functions/api/
- Netlify Background Functions — https://docs.netlify.com/build/functions/background-functions/
- Netlify function limits — https://docs.netlify.com/build/functions/configuration/
- Netlify Blobs (consistency, onlyIfMatch/onlyIfNew) — https://docs.netlify.com/build/data-and-storage/netlify-blobs/
- Netlify environment variables — https://docs.netlify.com/build/environment-variables/overview/
- Netlify rate limiting — https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/
