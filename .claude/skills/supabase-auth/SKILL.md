---
name: supabase-auth
description: "Supabase Auth in Beach Day (decision D6): email and password sign-up with confirmation, log in, log out, forgot password, Continue with Google, the PKCE flow, Site URL and redirect allow-list, which keys and env vars exist, and the UX and CSP rules that follow. Use when designing, building, configuring, testing or reviewing any login, account or auth-redirect work."
user-invocable: false
---

# Supabase Auth (D6)

Decision: `docs/decisions.md` D6 (amends D1, supersedes the D4 password gate). Evidence and quotes: `knowledge/supabase-auth-engineer/docs/`. Runnable proof: `knowledge/supabase-auth-engineer/examples/03-supabase-js-auth.test.ts`. Runbook: `docs/06-supabase-auth.md` (owned by `supabase-auth-engineer`).

## Keys and env vars
| Where | Names | Notes |
| --- | --- | --- |
| Browser (Vite) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Public by design (`sb_publishable_...`); only reaches what RLS allows |
| Netlify Functions | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Same values, read server-side |
| Supabase dashboard only | Google client ID and secret | Never in the repo, Netlify or the browser |
- The Supabase **secret key and the legacy `service_role` key are never used**, anywhere. Not in the build, not in functions, not in tests (except negative tests that prove they are refused). A secret key bypasses RLS.
- Never use a legacy `anon` JWT key (`eyJ...`) either; D6 names the publishable key.

## Browser client
```ts
createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: "pkce", detectSessionInUrl: true },   // supabase-js defaults to the implicit flow
});
```
- Sign up: `signUp({ email, password, options: { emailRedirectTo: <site>/auth/callback } })`. Email confirmation is on, so no session comes back until the link is clicked.
- Log in: `signInWithPassword({ email, password })`.
- Google: `signInWithOAuth({ provider: "google", options: { redirectTo: <site>/auth/callback } })`.
- Forgot password: `resetPasswordForEmail(email, { redirectTo: <site>/auth/reset })`, then on `/auth/reset` `updateUser({ password })`.
- Log out: `signOut({ scope: "local" })`. Always pass `scope`: the default `global` signs the user out on every device.
- To call our functions: read the access token from the session and send `Authorization: Bearer <access token>`. Never send the refresh token.
- The UI may hide the Agents link for non-admins, but **authorization happens only in functions** (`supabase-jwt-verification`).

## Supabase project settings
- Site URL: the exact production origin. Redirect URLs: exact `/auth/callback` and `/auth/reset` on production; `https://**--<site-name>.netlify.app/**` for deploy previews only if `security-engineer` approves; `http://localhost:<port>/**` for local dev.
- Google Cloud: a **Web application** OAuth client; Authorized redirect URI is exactly `https://<project-ref>.supabase.co/auth/v1/callback`. Google allows no wildcards. Scopes `openid`, email, profile.
- Email confirmation on. Minimum password length at least 8. Open lead items (region, plan, SMTP, consent screen, first `super_admin`): decisions.md "Still open" 4.

## UX and copy rules (Wren, frontend)
- Never reveal whether an email has an account: neutral copy for sign-up, sign-in errors and reset ("If an account exists for that address, we sent a link").
- WCAG 2.2 3.3.8: allow paste and password managers (`autocomplete="email"`, `"current-password"`, `"new-password"`), no puzzles.
- A signed-in non-admin who opens the Agents page sees a plain "You don't have access" message (403), not a login loop.

## CSP, service worker, storage
- CSP `connect-src` adds `https://<project-ref>.supabase.co`. No third-party script; Google sign-in is a full-page redirect, not an embedded script.
- The service worker never caches `/api/**`, any Supabase-origin response, or `/auth/callback` and `/auth/reset`.
- supabase-js stores the session in `localStorage`, which XSS can read. The strict CSP (no inline script, no third-party script) is the mitigation; the trade-off is recorded by `security-engineer`.

## Superseded (kept for history)
The console password gate (`CONSOLE_PASSWORD_HASH`, scrypt, `bd_session` cookie, CSRF tokens, `auth-login`/`auth-logout`) is **superseded by D6**. Don't build it. The Origin check stays as defence in depth.
