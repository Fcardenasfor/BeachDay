# Supabase Auth overview and sessions

Sources (retrieved 2026-12-13; supabase.com is blocked from this sandbox, so the page sources were read from the docs repo):
- https://supabase.com/docs/guides/auth (raw: https://raw.githubusercontent.com/supabase/supabase/master/apps/docs/content/guides/auth.mdx)
- https://supabase.com/docs/guides/auth/sessions (raw: .../content/guides/auth/sessions.mdx)

## What Auth is (quoted)
- "Authentication means checking that a user is who they say they are." "Authorization means checking what resources a user is allowed to access."
- "Supabase Auth uses JSON Web Tokens (JWTs) for authentication." "Auth integrates with Supabase's database features, making it easy to use Row Level Security (RLS) for authorization."
- "Auth uses your project's Postgres database under the hood, storing user data and other Auth information in a special schema. You can connect this data to your own tables using triggers and foreign key references."

## Sessions (quoted)
- "A session is represented by the Supabase Auth access token in the form of a JWT, and a refresh token which is a unique string."
- "Access tokens are designed to be short lived, usually between 5 minutes and 1 hour while refresh tokens never expire but can only be used once."
- "The `supabase-js` client library refreshes the session for you, because its `autoRefreshToken` option defaults to `true`." "In the browser, auto refresh pauses while the tab is hidden".
- "Most applications should use the default expiration time of 1 hour." "Values below 5 minutes, and especially below 2 minutes, should not be used".
- "Access tokens should generally be valid for at least as long as the longest running request in your application."
- After sign-out: "When a user signs out, the sessions affected by the sign-out are removed from the database entirely. You can check that the `session_id` claim in the JWT corresponds to a row in the `auth.sessions` table."
- HTTP-only cookies: "If your app uses any client side JavaScript to build a rich user experience, using HTTP-Only cookies is not feasible since only your server will be able to read and refresh the session of the user."

## What this means for Beach Day (D6)
- The browser keeps the session (supabase-js default storage is `localStorage`, see `supabase-js-auth-reference.md`) and sends the **access token** to our Netlify Functions as `Authorization: Bearer`. Functions never see the refresh token.
- An access token stays valid until `exp` even after sign-out (see `supabase-js-auth-reference.md`, `signOut`). The guard does not check `auth.sessions` (it can't without elevated access); the mitigations are the 1 h default expiry and the per-request role lookup. Revocation-sensitive checks are a `security-engineer` decision.
- Console chat turns finish within about 50 s, far inside a 1 h token.
