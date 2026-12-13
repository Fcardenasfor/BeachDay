# JWTs, signing keys, JWKS and getClaims

Sources (retrieved 2026-12-13):
- https://supabase.com/docs/guides/auth/jwts (raw: https://raw.githubusercontent.com/supabase/supabase/master/apps/docs/content/guides/auth/jwts.mdx)
- https://supabase.com/docs/guides/auth/jwt-fields (raw: .../content/guides/auth/jwt-fields.mdx)
- https://supabase.com/docs/guides/auth/signing-keys (raw: .../content/guides/auth/signing-keys.mdx)
- https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook (raw: .../content/guides/auth/auth-hooks/custom-access-token-hook.mdx)
- `getClaims` source: https://github.com/supabase/supabase-js (package `@supabase/auth-js`, `GoTrueClient` and `lib/helpers`), read from the installed `@supabase/supabase-js` 2.120.0 in `knowledge/node_modules`.

## Claims (quoted)
- `iss`: "Identifies the server which issued the token. If you append `/.well-known/jwks.json` to this URL you'll get access to the public keys". Example `"https://project_id.supabase.co/auth/v1"`.
- `aud`: "`authenticated`" or "`anon`". `exp`: "a time limit after which the token should not be trusted". `sub`: "the unique ID of the user". `role`: "The Postgres role to use when applying Row Level Security policies."
- Required claims on every access token: "`iss`, `aud`, `exp`, `iat`, `sub`, `role`, `aal`, `session_id`, `email`, `phone`, `is_anonymous`". Optional: "`jti`, `nbf`, `app_metadata`, `user_metadata`, `amr`".

## Verifying (quoted)
- "To verify the signature avoid implementing the algorithms yourself and instead rely on `supabase.auth.getClaims()`, or other high-quality JWT verification libraries for your language."
- JWKS: `GET https://project-id.supabase.co/auth/v1/.well-known/jwks.json`. "this endpoint does not return any keys if you are not using asymmetric JWT signing keys."
- jose example: `createRemoteJWKSet(new URL('https://project-id.supabase.co/auth/v1/.well-known/jwks.json'))` then `jwtVerify(jwt, PROJECT_JWKS)`.
- HS256 projects: "we recommend always verifying a user access token directly with the Auth server" (`GET /auth/v1/user` with `apikey` and `Authorization: Bearer <JWT>`).
- Algorithms: `ES256` (NIST P-256) and `RS256`; "We recommend using the P-256 elliptic curve instead."

## Caching (quoted)
- "This endpoint is ... cached by the Supabase Edge for 10 minutes". "Make sure that you do not cache this data for longer in your application, as it might make revocation difficult."
- "the Supabase client libraries may cache the keys in memory for an additional 10 minutes." "this multi-level cache is cleared every 20 minutes". "Urgent key revocation. ... your application components may still trust and authenticate JWTs signed with the revoked key."

## What `getClaims()` checks (from the library source, 2.120.0)
- It verifies the signature against the JWKS (or calls `getUser()` for symmetric keys) and rejects a missing or past `exp` (`validateExp`). **It does not check `iss` or `aud`.** So a guard built on `getClaims()` must still check `iss === <SUPABASE_URL>/auth/v1` and `aud === 'authenticated'` itself. Our reference guard uses jose `jwtVerify` with `issuer`, `audience`, `algorithms: ['ES256','RS256']` and `requiredClaims: ['exp','sub']`.
- `getUser()` "performs a network request to the Supabase Auth server, so the returned value is authentic" (JSDoc).

## Beach Day rules (D6)
- Every request: Bearer token → signature (JWKS), `iss`, `aud = authenticated`, `exp`, `sub` is a UUID, `role = authenticated` → role from `profiles`. 401 for any token failure, 403 for any role but `super_admin`.
- `user_metadata` and `app_metadata` claims are never used for authorization (`row-level-security.md`). The test sends a token with `user_metadata.role = super_admin` and expects 403.
- A Custom Access Token Hook could put the role into the token; that is ADR 0001's question (`software-architect`). Until then the role comes from `profiles` on every request, so a demotion applies on the next request.
- Open for `security-engineer`: jose's `createRemoteJWKSet` keeps fetched keys in memory in a warm function instance. That is key caching across requests, bounded by Supabase's own 10–20 min caches; it needs an explicit approval under D6 "nothing is cached across requests".
