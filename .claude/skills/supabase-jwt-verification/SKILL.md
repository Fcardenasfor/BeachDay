---
name: supabase-jwt-verification
description: "How every Beach Day Netlify Function verifies the Supabase access token and the super_admin role on every request (D6): Bearer parsing, JWKS signature, iss, aud, exp, sub, the publishable-key role lookup under RLS, 401 vs 403, fail-closed errors, no caching, and the guard's tests. Use when writing, testing or reviewing any function, the shared auth guard, or Approve."
user-invocable: false
---

# Supabase JWT verification and the function guard (D6)

Reference implementation and 8 passing tests: `knowledge/supabase-auth-engineer/examples/02-auth-guard/`. Quotes: `knowledge/supabase-auth-engineer/docs/jwts-signing-keys-jwks.md`. Code home: `netlify/functions/_shared/auth.*` (owned by `supabase-auth-engineer`, reviewed by `security-engineer`).

## Guard order (every protected function calls it first, on every request)
1. `Authorization` must match `^Bearer <header>.<payload>.<signature>$`. Otherwise **401**. No lookup happens before the token is valid.
2. Verify with jose `jwtVerify(token, JWKS, { issuer: "<SUPABASE_URL>/auth/v1", audience: "authenticated", algorithms: ["ES256", "RS256"], requiredClaims: ["exp", "sub"] })`. JWKS URL: `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` (asymmetric signing keys must be on). Then `role === "authenticated"` and `sub` is a UUID. Any failure: **401** with `WWW-Authenticate: Bearer`.
   - `getClaims()` checks signature and `exp` only, **not `iss` or `aud`**. If you use it, check those two yourself.
   - HS256 (legacy shared secret) and `alg: none` are rejected.
3. Role lookup with supabase-js built from `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY`, with `global.headers.Authorization = "Bearer <caller token>"`, `persistSession: false`: `from("profiles").select("role").eq("id", sub).retry(false).maybeSingle()`. RLS returns only the caller's row.
4. `role !== "super_admin"` or no row: **403**. Data API 401: **401**. Any other upstream error: **503**. Never pass on error (fail closed).
5. Pass `{ userId: sub }` to the handler. Approve puts this id (never the email) in the commit message.

## Rules
- Start-up check: refuse to run unless the key matches `sb_publishable_...`. The secret and `service_role` keys are never configured.
- Never authorize from `user_metadata`, `app_metadata` or any client-sent role. Never trust the UI hiding a link.
- No caching of tokens or roles across requests unless `security-engineer` approves. Note: jose's remote JWKS set keeps public keys in memory in a warm instance; that needs an explicit approval (open item).
- Responses: JSON `{ "error": "unauthorized" | "forbidden" | "auth_unavailable" }`, `Cache-Control: no-store`. Never echo the token, its claims or the upstream body. Never log the token.
- Unchanged by D6: the per-IP `rateLimit`, the daily budget, the path allow-list, prompt-injection controls, and the `Origin` check (now defence in depth; Bearer tokens are not sent automatically by the browser, so the CSRF-token design is superseded).

## Tests every guard change must keep green
401: missing, non-Bearer, malformed, expired, bad signature, wrong `iss`, wrong `aud`, `role` anon or service_role, missing or non-UUID `sub`, `alg: none`, HS256 (and no Data API call in any 401 case). 403: role `user`, no row, metadata claiming `super_admin`. 200: `super_admin`, with `apikey` = publishable key and `Authorization` = caller token asserted on the lookup. No caching: demotion applies on the next call. Fail closed: 401/500/503 upstream, one attempt each. Config: secret and legacy JWT keys refused.
