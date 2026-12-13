# API keys: publishable vs secret

Source: https://supabase.com/docs/guides/getting-started/api-keys (raw: https://raw.githubusercontent.com/supabase/supabase/master/apps/docs/content/guides/getting-started/api-keys.mdx; retrieved 2026-12-13).

## The two kinds (quoted)
- "Anything you ship: browser, mobile app, CLI, script | Publishable key | Anyone can read it, so it only reaches what Row Level Security allows"
- "Anything you control: server, Edge Function, cron job | Secret key | It bypasses Row Level Security, so it must never leave your control"
- Publishable key `sb_publishable_...`: "Safe to expose online: web page, mobile or desktop app, GitHub actions, CLIs, source code."
- `anon`: "Legacy version of publishable keys." `service_role`: "Legacy version of secret keys."
- "Publishable and secret keys are short strings, not JWTs. If a tool, tutorial, or AI assistant tells you to copy a long key that begins with `eyJ`, it was written for the legacy keys."
- "Creating publishable and secret keys doesn't revoke your legacy keys. Both key systems work at the same time." They "stay valid until you disable them".

## Roles (quoted)
- "Every key resolves to a built-in Postgres role, and that role is what your Row Level Security policies match on. Using a publishable key doesn't mean your user is anonymous: your application authenticates with the publishable key while your user authenticates separately through Supabase Auth with their own JWT."
- Publishable key without a user JWT → `anon`; with a user JWT → `authenticated`; secret key → `service_role`.
- "Policies never apply to a secret key, because `service_role` has the `BYPASSRLS` attribute."
- "Postgres evaluates table grants first, and only then applies Row Level Security. ... A missing grant returns a permission error ... whereas a policy that matches no rows returns an empty result."

## Headers (quoted)
- "Send publishable and secret keys on the `apikey` header, not on `Authorization: Bearer`."
- "The Data API's OpenAPI root, `GET /rest/v1/`, accepts only secret keys. A publishable key gets a `401` there, even though it works on table routes such as `/rest/v1/<table>`."
- Env names: "Server-only. Never prefix these, or your bundler will ship the key."

## Beach Day rules (D6)
- Browser: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (public by design). Functions: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.
- The secret key and the legacy `service_role` key are **never used** anywhere. The guard refuses any configured key that is not `sb_publishable_...` (`../examples/02-auth-guard/guard.ts`). Recommend the lead disables the legacy keys once nothing uses them (runbook, open item).
- Role lookups send `apikey: <publishable>` plus `Authorization: Bearer <caller's access token>`, so Postgres runs as `authenticated` with the caller's `sub` and RLS returns only their row (`../examples/02-auth-guard/02-auth-guard.test.ts` asserts both headers).
