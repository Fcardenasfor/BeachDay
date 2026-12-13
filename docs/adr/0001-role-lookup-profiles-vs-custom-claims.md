# 0001 — Read the role from `public.profiles` on every request, not from token claims

Status: accepted (2026-12-13, software-architect; security-engineer review in T10 of `docs/plan/2026-12-13-supabase-auth.md`)
Date: 2026-12-13

## Context
D6 (`docs/decisions.md`) gates the Agent Console on `public.profiles.role = 'super_admin'` and says every Netlify Function checks the access token **and** the role on every request, using only the project URL and the publishable key, never the secret or `service_role` key, and caching nothing across requests unless `security-engineer` approves. D1 (amended by D6) allows Supabase for identity and roles only. D4 keeps us on the Netlify Free plan.

The question is where a function gets the caller's role from. Facts this ADR relies on:
- Access tokens are short-lived, "usually between 5 minutes and 1 hour", and "Most applications should use the default expiration time of 1 hour" (`knowledge/supabase-auth-engineer/docs/auth-overview-and-sessions.md`). A token stays valid until `exp`, even after sign-out (same note).
- "Keep in mind that a JWT is not always up-to-date": a changed claim shows only after the token is refreshed (`knowledge/supabase-auth-engineer/docs/row-level-security.md`).
- `supabase.auth.getClaims()` (supabase-js 2.120.0 source) verifies the signature against the JWKS and rejects a missing or past `exp`, but does **not** check `iss` or `aud` (`knowledge/supabase-auth-engineer/docs/jwts-signing-keys-jwks.md`). So the reference guard verifies with jose `jwtVerify` and `issuer: <SUPABASE_URL>/auth/v1`, `audience: "authenticated"`, `algorithms: ["ES256", "RS256"]`, `requiredClaims: ["exp", "sub"]`, then checks `role === "authenticated"` and that `sub` is a UUID (`knowledge/supabase-auth-engineer/examples/02-auth-guard/guard.ts`).
- With the publishable key in `apikey` and the caller's token in `Authorization`, Postgres runs as `authenticated` with the caller's `sub`, and the select-own-row policy returns only their row (`knowledge/supabase-auth-engineer/docs/api-keys.md`, `row-level-security.md`; proved by `examples/01-profiles-rls/`).
- A Custom Access Token Hook "runs before a token is issued and allows you to add additional claims"; Supabase Auth checks the required claims after it runs "and return[s] an error if they are not present". Its "Add admin role" example grants `all on table public.profiles to supabase_auth_admin` (https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook, read from the docs repo on 2026-12-13).
- `raw_app_meta_data` "cannot be updated by the user" (RLS guide), but the supabase-js way to write it, `auth.admin.updateUserById`, is a server call made with the `service_role` key (auth-js 2.120.0 `GoTrueAdminApi.d.ts`).

## Options
| | A. `profiles` lookup per request under RLS | B. Custom Access Token Hook adds a role claim | C. Role in `app_metadata` |
| --- | --- | --- | --- |
| Demotion takes effect | **Next request** | When the token is next refreshed: up to the token lifetime (default 1 h); a stolen token keeps the old role until `exp` | Same as B |
| Extra latency per call | One Data API round trip (`GET /rest/v1/profiles?id=eq.<sub>&select=role`); not measured yet | None | None |
| Netlify Free cost (D4) | No extra function invocations; the lookup is a request counted on Supabase's side | None | None |
| Keys | Publishable key + caller's token only (D6) | Publishable key only, but adds a privileged Postgres function run by `supabase_auth_admin` with grants on `profiles` | Writing the role needs the `service_role` key (admin API), which D6 forbids, or a hand-edit of `auth.users` |
| Failure mode | Supabase Data API down → 503, fail closed | A bug in the hook blocks **every** token issue, so nobody can sign in or refresh | Role silently stale |
| Moving parts | One `select` under an RLS policy that is already tested | A hook function, its grants, its registration in the dashboard, and its own tests | An extra source of truth next to `profiles` |

## Decision
**Option A.** Every protected function calls the shared guard first (location: ADR 0002). The guard:
1. Accepts only `Authorization: Bearer <header>.<payload>.<signature>`; anything else is **401** and nothing is looked up.
2. Verifies the token with jose against `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`: issuer, audience `authenticated`, algorithms ES256/RS256 only (HS256 and `none` rejected), `exp` and `sub` required, `role === "authenticated"`, `sub` a UUID. Any failure is **401** with `WWW-Authenticate: Bearer`. If a later version uses `getClaims()` instead, it must still check `iss` and `aud` itself.
3. Reads the role with supabase-js built from `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` and `global.headers.Authorization = "Bearer <caller token>"`, `persistSession: false`: `from("profiles").select("role").eq("id", sub).retry(false).maybeSingle()`. One attempt, no retries.
4. No row or a role other than `super_admin` → **403**. Data API 401 → **401**. Any other upstream error → **503** (`auth_unavailable`). It never passes on error (fails closed).
5. Hands `{ userId: sub }` to the handler. Approve writes this id, never the email, into the commit message.

Token claims (`user_metadata`, `app_metadata`, any client-sent role) are never used for authorization. The role and the token are not cached across requests. The one exception under review is jose's remote JWKS set, which keeps the project's **public** keys in memory in a warm instance; that needs `security-engineer`'s explicit approval under D6 (open item, not decided here).

## Consequences
- Easier: demotion is immediate (next request), with no token revocation needed for the role. No secret or `service_role` key anywhere. No new Supabase feature to configure. The RLS policy set stays exactly as proved in `examples/01-profiles-rls/`.
- Harder: every console call pays one Supabase round trip and depends on the Data API being up (fail closed → 503 with a retry message in the UI). The 60 s streaming budget for `agent-chat` loses that round trip once per turn, which is small against the ~50 s working budget (`docs/03-architecture.md` §3).
- Not solved by this ADR: a token stays valid until `exp` after sign-out. The per-request role check limits the damage to a still-`super_admin` account; revocation-sensitive checks are a `security-engineer` decision.
- The background function `agent-job` receives no user token (`docs/04-agent-console.md` §5). It trusts `JOB_INVOKE_SECRET` and the Blobs job record that `jobs-start` wrote after the guard passed. A job keeps running for up to 15 min after its starter is demoted; it can only produce proposals, and Approve re-checks the role.
- Reversal trigger: if Supabase Data API latency or availability becomes the console's main failure, or Supabase usage limits bite, write a new ADR. Option B is the fallback, and it would need a `security-engineer` review of the hook's grants and a shorter token lifetime to bound demotion delay.

Follow-up tasks (orchestrator to route):
- `supabase-auth-engineer`: build the guard at the ADR 0002 location from `examples/02-auth-guard/` with its 401/403/503 tests (phase 3b).
- `security-engineer`: decide on in-memory JWKS public-key caching in warm instances; confirm the background-function exception above.
- `software-architect`: add `AuthResult` and the error body `{ error: "unauthorized" | "forbidden" | "auth_unavailable" }` to `src/types/` when `src/` is scaffolded.
- `netlify-engineer` / spike: measure the profiles lookup latency from a deployed function in the site's region.

## Sources
- https://supabase.com/docs/guides/auth/jwts, /jwt-fields, /signing-keys (via `knowledge/supabase-auth-engineer/docs/jwts-signing-keys-jwks.md`)
- https://supabase.com/docs/guides/auth/sessions (via `auth-overview-and-sessions.md`)
- https://supabase.com/docs/guides/database/postgres/row-level-security (via `row-level-security.md`)
- https://supabase.com/docs/guides/getting-started/api-keys (via `api-keys.md`)
- https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook (raw docs repo, read 2026-12-13)
- `@supabase/supabase-js` 2.120.0 source (`getClaims`, `GoTrueAdminApi`), installed in `knowledge/node_modules`
