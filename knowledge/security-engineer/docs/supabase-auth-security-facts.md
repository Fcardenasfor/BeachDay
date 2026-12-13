# Supabase Auth facts behind the D6 security decisions

Sources (retrieved 2026-12-13; supabase.com is blocked from this sandbox, so the docs were read from the docs repo and the server source on raw.githubusercontent.com):
- https://supabase.com/docs/guides/auth/redirect-urls and the Supabase Auth server source: https://github.com/supabase/auth `internal/utilities/request.go` (`IsRedirectURLValid`) and `internal/conf/configuration.go` (raw: `https://raw.githubusercontent.com/supabase/auth/master/...`)
- gobwas/glob v0.2.3 (the glob library the Auth server uses): https://github.com/gobwas/glob
- https://supabase.com/docs/guides/auth/sessions (raw: `supabase/supabase/master/apps/docs/content/guides/auth/sessions.mdx`)
- https://supabase.com/docs/guides/auth/identities and https://supabase.com/docs/guides/auth/auth-identity-linking
- https://supabase.com/docs/guides/auth/auth-mfa (raw: `.../guides/auth/auth-mfa.mdx`)
- jose 6.3.1 `createRemoteJWKSet` (installed in `knowledge/node_modules/jose`, `dist/types/jwks/remote.d.ts` and `dist/webapi/jwks/remote.js`)
- Supabase quotes on keys, JWKS, RLS and PKCE are in `knowledge/supabase-auth-engineer/docs/` and are not repeated here.

## 1. How the redirect allow-list is matched (server source)
- `IsRedirectURLValid` first allows any URL whose scheme and hostname equal the **Site URL** (any path).
- Otherwise it rejects decimal IPs, non-loopback IPs and odd hostnames, then matches the **whole URL string** (fragment removed) against each allow-list entry: `glob.MustCompile(uri, '.', '/')`, `pattern.Match(matchAgainst)`.
- In gobwas/glob, `*` stops at the separators `.` and `/`, but `**` "super wildcard" crosses them (readme: `api.**.com` matches `api.gi.hub.com`).
- **Run here (2026-12-13, Go + gobwas/glob v0.2.3, the exact call the server makes):**

| Allow-list entry | URL tried | Match |
| --- | --- | --- |
| `https://**--beachday.netlify.app/**` | `https://deploy-preview-12--beachday.netlify.app/auth/callback` | true |
| `https://**--beachday.netlify.app/**` | `https://evil.example/x--beachday.netlify.app/` | **true (any host)** |
| `https://**--beachday.netlify.app/**` | `https://evil.example/?q=--beachday.netlify.app/` | **true (any host)** |
| `https://**--beachday.netlify.app/**` | `https://a.b--beachday.netlify.app/x` | true |
| `https://*--beachday.netlify.app/**` | `https://deploy-preview-12--beachday.netlify.app/auth/callback` | true |
| `https://*--beachday.netlify.app/**` | `https://evil.example/x--beachday.netlify.app/` | false |
| `https://deploy-preview-*--beachday.netlify.app/**` | `https://deploy-preview-666--beachday.netlify.app/auth/callback` | true |
| `https://deploy-preview-*--beachday.netlify.app/**` | `https://evil.example/deploy-preview-1--beachday.netlify.app/` | false |
| `https://beachday.netlify.app/auth/callback` | the same URL | true |
| `https://beachday.netlify.app/auth/callback` | `.../auth/callback/../../x` | false |

  (`beachday` stands in for the Netlify site name.) **Conclusion:** the `https://**--<site>.netlify.app/**` pattern from the Supabase redirect-URL docs is an open redirect to any host, because `**` can swallow `evil.example/x`. The single-star forms (`*--<site>` and `deploy-preview-*--<site>`) stay on our site's previews, but still trust every preview build, and a PR preview runs code from whoever opened the PR. Encoded in `../examples/05-redirect-allowlist.test.ts`.

## 2. Sessions (quoted, sessions.mdx)
- Refresh-token reuse detection: "a refresh token can only be used once" (10 s reuse interval). "Should the reuse attempt not fall under these two exceptions, the whole session is regarded as terminated and all refresh tokens belonging to it are marked as revoked." "You can disable this behavior ... though it is generally not recommended."
- Time-boxed sessions, inactivity timeout and single session per user: "This feature is only available on Pro Plans and up." So on Free, a session lives "until the user signs out or performs some other action that terminates a session."

## 3. Identity linking (quoted)
- "Supabase Auth automatically links identities with the same email address to a single user."
- "Linking an identity to a user with an unverified email address could lead to pre-account takeover attacks. To prevent this, when Auth can link a new identity to an existing user, it removes any other unconfirmed identities linked to that user."
- "If you try to create an email account after previously signing up with OAuth using the same email, you'll receive an obfuscated user response with no verification email sent. This prevents user enumeration attacks."
- Consequence: whoever controls the lead's Google account **or** the lead's mailbox controls the `super_admin` user.

## 4. MFA (quoted, auth-mfa.mdx)
- "Users with weak passwords or compromised social sign-in accounts are prone to malicious account takeovers. These can be prevented with MFA".
- Assurance levels: `aal1`, and "`aal2`" after "a second factor, such as a TOTP code". Access tokens carry `aal` and an `amr` array ("ordered most recent method first") with `method` and `timestamp`.
- **Not verified:** which Supabase plans include TOTP MFA. Re-check https://supabase.com/docs/guides/auth/auth-mfa/totp and the pricing page before requiring it.

## 5. jose `createRemoteJWKSet` (6.3.1, from the installed type docs and source)
- Defaults: `timeoutDuration` 5000 ms; `cooldownDuration` 30000 ms ("Time ... after a successful fetch before a missing key can trigger another fetch"); `cacheMaxAge` 600000 ms ("Maximum age of cached keys ... `Infinity` disables expiry").
- Fetches with `redirect: "manual"` and requires HTTP 200 + a JSON key set.
- When keys are stale it re-fetches before verifying; if that fetch fails the verification throws. It does **not** fall back to the stale keys, so a JWKS outage fails closed.
- An unknown `kid` triggers one re-fetch, but only after the cooldown.
- `jwksCache` symbol: "Only trusted application code must be allowed to write this cache; its keys are trusted for signature verification." Beach Day never uses it (no persisted key cache).
- Proven in `../examples/04-jwks-cache-and-role.test.ts`.
