# Beach Day threat model and security controls (D6)

Owner: `security-engineer`. Written 2026-12-13 for decision D6 (Supabase Auth plus a `super_admin`-only Agent Console). The short version lives in [04-agent-console.md](../04-agent-console.md) §4. When this file and §4 disagree, fix both; `docs/decisions.md` wins over both.

Evidence keys used below:
- `K:sec/<note>` is `knowledge/security-engineer/docs/<note>.md`.
- `K:sae/<note>` is `knowledge/supabase-auth-engineer/docs/<note>.md`.
- `ex03`–`ex05` are `knowledge/security-engineer/examples/0N-*.test.ts`.
- `sae-ex01`/`sae-ex02` are the `supabase-auth-engineer` examples (RLS, guard).

All of them run in `cd knowledge && npm run verify`.

## 1. What we protect, and from whom

| Asset | Why it matters |
| --- | --- |
| `main` of `fcardenasfor/beachday` | Approve commits straight to `main` and Netlify deploys it to production (D3). Whoever can Approve can ship code to every visitor. |
| The `super_admin` role | The only thing that unlocks chat, proposals and Approve (D6). |
| `GITHUB_TOKEN` (fine-grained PAT, D5), `ANTHROPIC_API_KEY`, `JOB_INVOKE_SECRET` | Write access to the repo; spending money; starting background jobs. |
| The Claude budget | Cost abuse. |
| Users' accounts (email, password, Google identity) | Personal data. The forecast app works signed out; accounts exist for the console. |

Attackers we plan for:
- an anonymous internet user
- a signed-up ordinary `user`
- a malicious PR author (deploy previews)
- prompt-injected text in repo files or chat
- an XSS payload in our own origin
- someone who phishes or takes over the lead's Google account or mailbox
- a malicious npm dependency

## 2. Top risks (ranked)

| # | Risk | Main controls (all must hold) |
| --- | --- | --- |
| R1 | **Stolen `super_admin` session.** XSS reads the access and refresh tokens from `localStorage`, or the lead is phished, or a device is left signed in. The attacker then Approves a malicious commit. | Strict CSP and no third-party script (§5). Human diff review before Approve. Path deny list (§7). Access tokens live 1 h. Refresh-token reuse detection. Kill switch: demote the role, which takes effect on the next request (§9). |
| R2 | **Role escalation.** A user updates their own `profiles.role`, sets `user_metadata.role`, or forges a claim. | RLS on, select-own-row only, no client insert/update/delete grant or policy. Rows come only from the `security definer` trigger. The role is never read from metadata or claims (`sae-ex01`, 13 SQL tests). The guard reads `profiles` on every request (`sae-ex02`). |
| R3 | **Forged or confused token.** `alg: none`, HS256 with a leaked legacy secret, wrong `iss`/`aud`, a key embedded in the header. | jose `jwtVerify` with `algorithms: ES256/RS256`, `issuer`, `audience: authenticated`, `exp`, `sub` UUID, `role = authenticated`. The JWKS URL comes only from `SUPABASE_URL`. Revoke the legacy JWT secret (§6). Tests: `sae-ex02`, `ex04` (embedded `jwk`, `jku`). |
| R4 | **Secret-key leak.** An `sb_secret_...` or legacy `service_role` key in the repo, Netlify, logs or chat bypasses RLS, so its holder can make themselves `super_admin`. | No secret key is ever created or configured (D6). The guard refuses any non-publishable key at start-up. A proposal secret scan includes `sb_secret_` and any JWT (`ex03`). Deactivate the legacy keys (§6). A build check fails if a secret-key name appears (`netlify-engineer`). |
| R5 | **Redirect allow-list abuse (open redirect, login CSRF).** An attacker starts a Google or password-reset flow with their own PKCE verifier and a `redirect_to` they control. They redeem the code and get the victim's session. | Allow-list holds only the exact production `/auth/callback` and `/auth/reset` URLs, plus `http://localhost:<port>/**`. **No deploy-preview entries** (S1, §4). No `?next=` redirector in our app (§4, W-c). |
| R6 | **Google account or mailbox takeover.** Supabase links identities by email, so whoever controls the lead's Google account or mailbox controls the `super_admin` user. | The lead turns on 2-step verification on Google and on the mailbox, and uses a password-manager password of 15+ characters for the Supabase account. Recommended next step: TOTP MFA for `super_admin` (open item O3). |
| R7 | **Email enumeration** through sign-up, sign-in or reset copy. | Neutral copy everywhere (Wren, `design/ux/auth-flows.md`). Supabase's own responses already obfuscate (`K:sae/password-auth-and-reset`, `K:sec/supabase-auth-security-facts` §3). |
| R8 | **Prompt injection** proposes a harmful change. | Tools are read-only except `propose_change`, which only stores a proposal. No tool commits. Path allow-list and deny list in code (§7), human diff review, Approve re-checks everything (`K:sec/owasp-llm-prompt-injection`). |
| R9 | **Cost abuse.** | Every function is guarded (anonymous and `user` callers never reach Claude), per-IP `rateLimit`, daily Blobs budget, token and step caps, Anthropic spend limit (`docs/04-agent-console.md` §4.6). |
| R10 | **Bad first-`super_admin` promotion.** The wrong account, or an attacker's pre-registered account, gets promoted. | Promote by user **id** after checks (§8). |
| R11 | **PAT misuse or expiry.** | Fine-grained, one repo, Contents only, 90-day expiry, production context only (D5). Rotation runbook in §10. |
| R12 | **Supply chain.** | Committed lockfile, `npm audit` in CI, few dependencies, review for new ones. Console agents can't change package files (§7). |

## 3. The auth gate (D6), control by control

Every protected function (`agents`, `agent-chat`, `proposals`, `approve`, `jobs-start`, `jobs-status`) runs the shared guard first, on every request. The guard lives in `netlify/functions/_lib/auth/guard.mts`: owner `supabase-auth-engineer`, reviewer `security-engineer`, ADR 0002. It runs in this order:

1. **Method and Origin** (state-changing endpoints):
   - POST only.
   - `Sec-Fetch-Site`, if present, must be `same-origin`.
   - `Origin` must equal the site origin exactly. A missing `Origin` is refused.
   - Failure gives 403 before any token work (`ex04`).
   - Read-only GET endpoints skip this step but still run steps 2–4.
2. **Bearer parse:**
   - `^Bearer <h>.<p>.<s>$`, else 401.
   - No lookup happens before the token is valid.
3. **Verify** with jose `jwtVerify`:
   - Options: `issuer: <SUPABASE_URL>/auth/v1`, `audience: "authenticated"`, `algorithms: ["ES256","RS256"]`, `requiredClaims: ["exp","sub"]`.
   - Then check `role === "authenticated"` and that `sub` is a UUID.
   - Any failure gives 401 with `WWW-Authenticate: Bearer`.
   - If the key set can't be fetched, give 503 `auth_unavailable` (fail closed). See finding F1 in §12.
4. **Role:**
   - Run `profiles.select("role").eq("id", sub).retry(false).maybeSingle()`.
   - Use a client built from `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, with the caller's token in `Authorization`. RLS then returns only the caller's row.
   - No row, or any role other than `super_admin`: 403.
   - Data API 401: 401. Anything else: 503.
   - One attempt, never a pass on error.
5. **Pass** `{ userId: sub }`. Approve writes this id, never the email, into the commit message.

Response rules:
- Body is `{"error": "unauthorized" | "forbidden" | "auth_unavailable"}` with `Cache-Control: no-store`.
- Never echo or log the token or its claims. The claims include `email`; log only `sub`.
- No CORS headers on any function.

**CSRF with bearer tokens.** CSRF needs an ambient credential, and there is none: no cookie, and a cross-site page can't attach `Authorization` without a CORS preflight we never approve. So the CSRF-token design is superseded. The Origin check stays as defence in depth (D6). The real CSRF-like risk moved to the auth redirect (R5).

## 4. Decisions (security-engineer, 2026-12-13)

D6 lets `security-engineer` approve caching. The other items are inside the controls D6 delegates. Nothing here reopens a lead decision; items that need the lead are marked.

### Q1 / ADR-0001 (b) / docs/06 caching note: JWKS public-key cache in warm instances. **Approved, with conditions.**
- **Approved:** one module-scope `createRemoteJWKSet(new URL(SUPABASE_URL + "/auth/v1/.well-known/jwks.json"), { cacheMaxAge: 600_000, cooldownDuration: 30_000, timeoutDuration: 5_000 })`.
  - **Public keys only.** jose's defaults happen to match these values, but set them explicitly.
- **Never allowed:**
  - `cacheMaxAge: Infinity` or more than 10 min.
  - the `jwksCache` symbol, or any persisted key cache (Blobs, files, env).
  - a JWKS URL taken from the token (`iss`, `jku`, `x5u`, `jwk`).
  - caching a verified token, a `sub`→role mapping or a guard result.
- **The role is never cached.** A demotion applies on the next request (`ex04`, `sae-ex02`).
- **Why:**
  - Fetching the JWKS on every call adds a network hop and makes Supabase's edge a per-request dependency.
  - A cached *public* key grants nothing by itself.
  - The cost is a revocation window. Our cache holds a key for at most 10 min, plus Supabase's edge cache of 10 min ("cleared every 20 minutes", `K:sae/jwts-signing-keys-jwks`), so worst case about 20 min.
  - This window only matters if a Supabase **signing private key** leaks, which our code can't cause.
  - For a stolen *user token* the kill switch is the role (§9), and that is not cached.
- **Emergency:** after revoking a signing key, trigger a Netlify redeploy. New deploys start new function instances with empty caches.
- **Fail closed:** jose doesn't reuse stale keys when a re-fetch fails (`ex04`).

### Q2 / S1: auth on Netlify deploy previews. **No.** Add no preview pattern to the production project's redirect allow-list.

| Option | Verdict |
| --- | --- |
| `https://**--<site>.netlify.app/**` (Supabase docs' suggestion) | **Refused.** The Auth server matches the whole URL with gobwas/glob, and `**` crosses `.` and `/`. So `https://evil.example/x--<site>.netlify.app/` matches: an open redirect to **any host**. Proven with the real Go library (`K:sec/supabase-auth-security-facts` §1, `ex05`). Also matches branch deploys. |
| `https://deploy-preview-*--<site>.netlify.app/**` | **Refused.** Stays on our previews, but every PR preview runs code from whoever opened the PR. A hostile preview page that receives a code it started (attacker-held PKCE verifier) gets a full session. PKCE doesn't help when the attacker starts the flow (`K:sec/owasp-oauth2-browser-storage`). |
| None (chosen) | Previews serve the forecast app signed out. The console on a preview shows "Sign in on the production site". e2e tests use mocked `/auth/v1/*` (docs/05). |

- If auth on previews is ever needed, use a **separate Supabase project** that has no `super_admin` of consequence and no link to production. That would be a new request through the orchestrator.
- `netlify-engineer` should still confirm whether Deploy Previews build fork PRs, and turn that off if it's on.

### Q3: session in `localStorage`. **Accepted, with required controls.**
- **Context:**
  - OWASP advises against session identifiers in `localStorage` (`K:sec/owasp-oauth2-browser-storage`).
  - Supabase says HttpOnly cookies are "not feasible" for a client-side app without our own server-side auth, and D1 forbids a server for that (`K:sae/auth-overview-and-sessions`).
  - `sessionStorage` would lose the session when the installed PWA closes, and it is just as readable by XSS.
  - Memory-only storage forces a sign-in on every launch.
  - None of these changes what an XSS payload can do while the page is open: it can call our functions with the live token either way.
- **So the control is to prevent XSS. All of these are required:**
  1. CSP on every HTML response:
     - `script-src 'self'`, with no `'unsafe-inline'` or `'unsafe-eval'`.
     - `connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com https://<project-ref>.supabase.co`, which also limits exfiltration.
     - `img-src 'self' data:`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`.
  2. No third-party script, tag manager or analytics. Google sign-in is a full-page redirect, never an embedded script.
  3. Chat and proposal output is rendered as text or sanitised Markdown: no raw HTML, no `innerHTML`/`dangerouslySetInnerHTML` with model or repo text, no remote images.
  4. Keep the default 1 h access-token expiry. Never raise it.
  5. Keep refresh-token reuse detection on. It is the default; don't disable it (`K:sec/supabase-auth-security-facts` §2).
  6. The service worker never caches `/api/**`, Supabase responses, `/auth/callback` or `/auth/reset`.
- Future defence in depth (not required now): Trusted Types (`require-trusted-types-for 'script'`), once browser support is confirmed.

### Q4: role lookup has no retries. **Confirmed.**
- One attempt (`.retry(false)`).
- Data API 401 gives 401. Any other error gives 503 `auth_unavailable`, never a pass.
- The browser may offer a "Try again" button. Nothing retries automatically in a loop.
- The same applies to a JWKS fetch failure (503).

### Q5: `sb_secret_` in the secret scan. **Confirmed, and extended.** The proposal scan rejects:
- `sk-ant-`, `ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_`, `github_pat_`, `sb_secret_`
- `-----BEGIN ... PRIVATE KEY-----`, `AKIA...`
- **any JWT-shaped string**: a legacy `anon`/`service_role` key or a user access token is a leak either way
- high-entropy values assigned to secret-looking names

`sb_publishable_...` is public by design and allowed (`ex03`). The same scan should also run in CI on the whole repo (`netlify-engineer`).

### Q6: `supabase/**` and `src/auth/**` on the console deny list. **Yes, both.**
- `supabase/**` holds migrations, RLS and the trigger, the base of R2.
- `src/auth/**` holds the supabase-js client: `flowType`, `redirectTo`, `signOut` scope, and where tokens go.
- The console's Approve skips the team review that these paths need (`supabase-auth-engineer` authors, `security-engineer` reviews). So they become human-approved-only, changed in Claude Code sessions with review.
- **Honest limit:** any `src/**` code runs in the same origin and could read `localStorage`. The deny list raises the bar for subtle auth changes; the human diff review and the CSP remain the controls for the rest.
- The guard path `netlify/functions/_lib/auth/**` (ADR 0002) is already covered by `netlify/**`; `ex03` asserts it.

### Q7 / W-a: Log Out scope. **`signOut({ scope: "local" })` for "Log Out", plus a separate "Log Out Everywhere" (`scope: "global"`). Agree with Wren's copy.**
- `local` removes this device's session and makes a best-effort revoke of this device's refresh token. Other devices stay signed in.
- `global` revokes all refresh tokens.
- **Neither revokes an access token already issued.** It stays valid until `exp` (≤ 1 h). That's why Wren's "an open device keeps access for up to an hour" note is right.
- For a suspected compromise, use the kill switch (§9), not Log Out.

### W-b: the up-to-1-hour window. **Accepted for now. No per-request session lookup.**
- The window only matters while the account is still `super_admin`.
- Demotion (§9) closes it on the next request, because the role is read every time.
- A per-request `getUser()` adds an Auth-server round trip to every call.
- It is **not verified** that `GET /auth/v1/user` rejects a token whose session was signed out. Supabase only says to check `session_id` against `auth.sessions`, which needs elevated access we refuse (`K:sae/auth-overview-and-sessions`).
- Open item O4: `supabase-auth-engineer` verifies that behaviour. If it does reject, I will consider requiring it on **Approve only**.

### W-c: return-after-login. **Approved, with conditions.**
- Store the target in `sessionStorage`, never in a `?next=` parameter.
- On use, accept it only if it is an exact member of a fixed list of app paths (for example `/`, `/console`, `/beach/<id>` matched by a strict pattern). It must start with a single `/`: no `//`, no scheme, no backslash.
- Delete it after one use. Anything else goes to `/`.
- This keeps our app from becoming the open redirector that R5 needs (`K:sec/owasp-oauth2-browser-storage`).

### W-d: "Confirm your email" only after a correct password. **Acceptable.** It reveals that an account exists only to someone who already knows that account's password. Every other sign-in failure must use the same neutral message.

### Supabase set-up items from docs/06
- **Deactivate the legacy `anon` and `service_role` keys, and revoke the legacy JWT secret, at set-up: approved, required.**
  - Order: turn on asymmetric ES256 and confirm the JWKS lists it, then wait at least 1 h 15 min (token expiry plus margin), then revoke the legacy secret, then deactivate the legacy keys.
  - Nothing in Beach Day uses them.
  - While the legacy HS256 secret is trusted, anyone holding it can mint tokens the Data API accepts (R3, R4).
- **Leaked-password protection is Pro-only: accepted risk on Free, with mitigations.**
  - Project minimum password length: at least 8 (Supabase, `K:sae/password-auth-and-reset`).
  - The `super_admin` account uses Google with 2-step verification, or a password-manager password of 15+ characters (OWASP: under 15 is weak without MFA, `K:sec/owasp-oauth2-browser-storage`).
  - Ordinary `user` accounts hold no data and no privilege.
  - Revisit if the Supabase plan changes (lead, "Still open" 4).

### ADR 0001 (a): the background function `agent-job` has no user token. **Accepted as a bounded exception, with required controls. Needs the lead to acknowledge it (a one-line consequence under D6), because D6 says "every function, every request".**

Why there's no alternative:
- Re-checking the role inside the job would need either the user's token, which expires and must not be stored in Blobs, or a privileged Supabase key. D6 forbids the privileged key.

Required controls:
1. **Invocation:**
   - `agent-job` runs only with header `x-job-invoke: <JOB_INVOKE_SECRET>`, compared with `timingSafeEqual`.
   - The secret is at least 32 random bytes, production context only, never `VITE_`, never logged.
   - Otherwise return 404 and do no work.
2. **Job record:**
   - `jobs-start` is guarded (`super_admin`). It writes the Blobs record `{ id, userId, status: "queued", createdAt }`, with no token in it.
   - `agent-job` moves `queued` → `running` with `onlyIfMatch`, so a replayed invocation can't run a job twice.
   - The record must be under 2 minutes old at start.
3. **Can't escalate:**
   - The job has the same tool surface as chat: read, plus `propose_change`. **No tool commits.** Proposals are pending until a `super_admin` Approves, and Approve re-runs the full guard.
4. **Bounded:**
   - Stops at about 13 min with `needs_continue`.
   - **Continuing needs a new guarded request** (`jobs-start`/continue with a fresh token), which re-checks the role. A job never chains itself.
   - Counts against the daily budget.
5. **Cancel:**
   - Any guarded `super_admin` call can set `cancelled` on the record.
   - `agent-job` checks it before each step.
   - The §9 kill switch includes cancelling running jobs.

Residual risk: a demoted starter's job may keep producing *proposals* for up to about 13 min. Accepted.

## 5. Browser and headers policy (with `netlify-engineer`)
- The CSP is as in Q3. `public/_headers` and `netlify.toml` are on the deny list.
- Also send:
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `X-Content-Type-Options: nosniff`
  - `Permissions-Policy` with unused features disabled
  - `Strict-Transport-Security` (Netlify serves HTTPS)
- HTML and `sw.js` get `no-cache`.
- Function responses carry `Cache-Control: no-store` and no CORS headers.
- No tokens in URLs. The PKCE `?code=` is single-use, lives 5 minutes, and is cleared from the address bar by supabase-js.

## 6. Keys and secrets

| Name | Where | Rule |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser build | Public by design. The publishable key only reaches what RLS allows. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Functions | Same values. The guard refuses anything that is not `sb_publishable_...`. |
| Supabase secret key (`sb_secret_...`), legacy `service_role` and `anon` keys, legacy JWT secret | **Nowhere** | Never created, configured, logged or committed. Legacy ones get deactivated or revoked at set-up (§4). A build check fails if one appears. |
| Google OAuth client secret | Supabase dashboard only | Never in the repo, Netlify or the browser. |
| `GITHUB_TOKEN` | Netlify, production context only, secret | D5. §10. |
| `ANTHROPIC_API_KEY`, `JOB_INVOKE_SECRET` | Netlify, secret | Never `VITE_`. Free plan has no scopes, so the build must never print env (D4). |

## 7. Agent Console path policy (server-side, default deny; `ex03`)
- **ALLOW:** `src/**`, `public/**`, `data/**`, `docs/**`, `tests/**`, `index.html`.
- **DENY (wins, checked case-insensitively):**
  - `netlify/**` (includes `_lib/auth/**` and `_lib/security/**`), `netlify.toml`
  - `public/_headers`, `public/_redirects`
  - `.claude/**`, `.github/**`, `scripts/**`
  - **`supabase/**`, `src/auth/**`** (new, Q6)
  - `package.json`, lockfiles, `.env*`, keys and certificates
- Normalise first. Reject absolute paths, `..`, `.`, empty segments, backslashes, control characters, `%`-encoding and non-NFC names.
- At most 10 files, 200 KB each, mode `100644`, UTF-8. Secret scan as in Q5.
- Checked at propose time **and** again at Approve.

## 8. First `super_admin`: runbook risk (R10) and required checks
The lead runs the promotion in the Supabase SQL editor (D6; `docs/06-supabase-auth.md` §8). Required checks before promoting:
1. The lead has signed up, confirmed the email and signed in once, on the production site.
2. Look up the lead's own user id, read from their session or from `auth.users`, and check:
   - `email_confirmed_at is not null`
   - `auth.identities` for that id lists only the providers the lead used
3. Promote **by id**, not by email, and confirm exactly one row changed:
   `update public.profiles set role = 'super_admin' where id = '<lead-user-id>';`
   Then `select id, role from public.profiles where role = 'super_admin';` must return exactly that one row.
4. Re-run the query in step 3 monthly and after any incident. Anything unexpected gets demoted at once (§9).

Never paste a real email or id into the repo.

## 9. Incident response and rollback
- **Kill switch (suspected stolen session or compromised lead account), in order:**
  1. In the SQL editor: `update public.profiles set role = 'user' where role = 'super_admin';`. Every console call gets 403 on the next request, because the role isn't cached.
  2. Cancel running jobs (set `cancelled` in the `jobs` store).
  3. Sign out everywhere (`global`) once the account is back under the lead's control.
  4. Change the Google, mailbox and Supabase passwords.
  5. Re-promote by id (§8).
- **Bad commit reached `main`:**
  1. Netlify → Deploys → publish the last good deploy.
  2. Add a revert commit on `main`.
  3. Review every proposal approved since the incident started.
- **Secret leak:**
  - `GITHUB_TOKEN`: revoke it in GitHub at once, then rotate (§10).
  - `ANTHROPIC_API_KEY`: rotate it in the Claude Console and update Netlify.
  - Any Supabase secret or legacy key found: follow docs/06 §9.
  - After any of these, redeploy.
- **Signing-key compromise (Supabase side):** rotate or revoke in Supabase, then redeploy to clear warm JWKS caches (§4 Q1).

## 10. GitHub PAT (D5) runbook
- **Create** per `docs/04-agent-console.md` §4.3: owner `fcardenasfor`, only `beachday`, Contents read/write, 90-day expiry.
- **Rotate** before expiry (dual-credential, `K:sec/owasp-csp-secrets-input-validation`):
  1. Create the new token.
  2. Update `GITHUB_TOKEN` (production context) in Netlify.
  3. Redeploy.
  4. Run one read through the console.
  5. Revoke the old token.
  6. Set the next reminder.
- An expired token surfaces as a clear "token expired" error. Approve fails closed.

## 11. Review checklist (D6 additions)
- [ ] Every protected function calls the guard first. 401, 403 and 503 tests exist and pass (`sae-ex02`).
- [ ] JWKS options match §4 Q1. No role, token or guard-result cache.
- [ ] No secret, `service_role` or legacy key anywhere. Role is never read from metadata or claims. No client write path to `profiles`.
- [ ] Redirect allow-list passes `ex05`'s policy check: no `**`, no preview patterns.
- [ ] No `?next=` redirector. Return-after-login follows W-c.
- [ ] CSP as in Q3. No inline or third-party script. Chat output is escaped.
- [ ] Deny list includes `supabase/**` and `src/auth/**`.
- [ ] `agent-job` controls 1–5 from §4 are in code and tested.

## 12. Findings for others (non-blocking unless marked)
- **F1 (non-blocking, `supabase-auth-engineer`):**
  - `knowledge/supabase-auth-engineer/examples/02-auth-guard/guard.ts`, around line 55, maps every `jwtVerify` failure to 401, including a JWKS fetch failure.
  - Distinguish them, as `ex04`'s `keyResolver` does: a key-set fetch error gives 503 `auth_unavailable`; `JWKSNoMatchingKey` stays 401.
  - It fails closed either way, but a 401 during a Supabase outage pushes the client into a sign-in loop.
- **F2 (blocking for docs/06 and skill text, `supabase-auth-engineer` / `agent-builder`):**
  - Remove the recommendation of `https://**--<site>.netlify.app/**` from `docs/06` §4.2, `K:sae/pkce-and-redirect-urls` and the `supabase-auth` skill.
  - Replace it with "no preview entries (S1)".
- **F3 (`netlify-engineer`):** a build or CI check that fails on `sb_secret_`, `service_role` or a JWT in env names or the bundle; check whether fork-PR deploy previews are on; add `object-src 'none'` and `form-action 'self'` to the CSP.

## Open items
- **O1:** the lead acknowledges the `agent-job` exception (§4, ADR 0001 (a)).
- **O2:** TOTP MFA for `super_admin` (the guard would require `aal === "aal2"`). Recommended. Plan availability isn't verified (`K:sec/supabase-auth-security-facts` §4), so it needs a lead decision.
- **O3:** the lead's Google and mailbox 2-step verification (a runbook step in docs/06).
- **O4:** verify whether `GET /auth/v1/user` rejects a signed-out session (W-b).

## Sources
OWASP cheat sheets (JWT, REST, OAuth2, HTML5, Authentication, CSRF, LLM prompt injection), the Supabase Auth docs, the Supabase Auth server source, gobwas/glob and jose 6.3.1. All are quoted, with links and retrieval dates, in `knowledge/security-engineer/docs/` and `knowledge/supabase-auth-engineer/docs/`.
