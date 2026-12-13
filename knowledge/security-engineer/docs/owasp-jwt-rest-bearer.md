# OWASP: bearer JWTs for API access control (D6 function guard)

Sources (retrieved 2026-12-13 from the OWASP/CheatSheetSeries GitHub repo, `master/cheatsheets/*.md`):
- https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html

## Verifying the token (quoted)
- "A relying party must verify the integrity of the JWT based on its own configuration or hard-coded logic. It must not rely on the information of the JWT header to select the verification algorithm." (REST)
- "For JWTs used for API access control, require and validate `iss`, `aud`, and `exp` by default". (REST)
- "Make sure that `"alg":"none"` is not accepted by your JWT parser." "if possible, hardcode the accepted algorithms and do not mix public-key digital signatures algorithms and MAC algorithms." (JWT)
- Header key material: "Do not take the verification key from the token unless that key can be tied, through a chain of trust, to a root trust anchor associated with the issuer." "Prefer trust material established out of band, such as a pinned key or the `jwks_uri` published in the issuer's metadata." (JWT)
- Issuer confusion: "Validate `iss` against what the deployment trusts, as a case-sensitive comparison of the whole string including scheme and path." "Select the verification key from the set bound to the validated `iss` ... never verify against a union of keys from several issuers." (JWT)
- "Validate that the recipient's own identifier is present in `aud`". (JWT)

## Revocation and confidentiality (quoted)
- REST: when a session ends before `exp`, "a unique, server-issued identifier (the `jti` claim ...) should be submitted to a denylist". JWT: using "the raw JWT or a secure hash of the JWT ... as the denylist key is *not safe*" (JWT malleability).
- "A signed JWT ... provides integrity and authenticity, but not confidentiality. ... the claims remain exposed elsewhere: in application logs, in browser storage, in referrer headers". (JWT)

## Responses (quoted, REST)
- "Return `401` for a missing or invalid key, and `403` for a valid key that lacks access to the resource."
- "Respond with generic error messages - avoid revealing details of the failure unnecessarily." "Consider logging token validation errors in order to detect attacks."
- "`Cache-Control: no-store` ... does not prevent storage by application code: the Cache API does not honor HTTP caching headers." (So the service worker must exclude `/api/**` itself.)
- CORS: "Disable CORS headers if cross-domain calls are not supported/expected."
- "Passwords, security tokens, and API keys should not appear in the URL".

## How Beach Day applies them (D6)
| OWASP point | Beach Day |
| --- | --- |
| Algorithms from config, not the header | `algorithms: ["ES256", "RS256"]` in `jwtVerify`; HS256 and `none` refused (tests in `knowledge/supabase-auth-engineer/examples/02-auth-guard/`) |
| Key from out-of-band `jwks_uri` | JWKS URL is built only from the `SUPABASE_URL` env var. `jku`, `x5u`, `jwk` headers are never used (jose's `createRemoteJWKSet` ignores them) |
| `iss`, `aud`, `exp` required | `issuer: <SUPABASE_URL>/auth/v1`, `audience: "authenticated"`, `requiredClaims: ["exp","sub"]` |
| Revocation | No `jti` denylist. Revocation path is the role: demote in `profiles` and the next request gets 403 (no role cache). Access tokens live ≤ 1 h (Supabase default) |
| Claims are not confidential | Supabase tokens carry `email`. Never log the token or its claims; log only `sub` |
| 401 vs 403, generic errors, `no-store` | `{error: "unauthorized" \| "forbidden" \| "auth_unavailable"}`, `Cache-Control: no-store` |
| No CORS | Functions send no `Access-Control-Allow-*` headers. A cross-origin page can't send `Authorization` without a preflight that succeeds, so it fails |
| No tokens in URLs | Only the `Authorization` header. Never a `?token=` query |
