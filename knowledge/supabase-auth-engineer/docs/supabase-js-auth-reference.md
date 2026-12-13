# supabase-js auth reference (the methods Beach Day uses)

Sources (retrieved 2026-12-13):
- https://supabase.com/docs/reference/javascript/auth-api (spec: https://raw.githubusercontent.com/supabase/supabase/master/apps/docs/spec/supabase_js_v2.yml; method text comes from the library's TSDoc)
- https://github.com/supabase/supabase-js (`@supabase/auth-js` `GoTrueClient`, `@supabase/postgrest-js`): quotes below are the TSDoc of `@supabase/supabase-js` **2.120.0**, pinned in `knowledge/package.json` and read from `knowledge/node_modules`.
- Every call below is exercised against a fake fetch in `../examples/03-supabase-js-auth.test.ts`.

## Client
- `createClient(url, key, { auth: { flowType, storage, autoRefreshToken, persistSession, detectSessionInUrl }, global: { headers, fetch } })`.
- Spec notes: "By default, the supabase client sets `persistSession` to true and attempts to store the session in local storage."
- Library default `flowType: 'implicit'` (`DEFAULT_OPTIONS` in `GoTrueClient`). **Beach Day sets `flowType: 'pkce'`**; the example proves the implicit default sends no `code_challenge`.

## Methods (TSDoc quoted)
| Method | Quote | HTTP seen in the example |
| --- | --- | --- |
| `signUp({ email, password, options: { emailRedirectTo } })` | "Creates a new user. Be aware that if a user account exists in the system you may get back an error message that attempts to hide this information from the user." "@returns A user if the server has "autoconfirm" OFF" | `POST /auth/v1/signup?redirect_to=…`, body has `code_challenge`, `code_challenge_method: s256`; no session returned |
| `signInWithPassword({ email, password })` | "Be aware that you may get back an error message that will not distinguish between the cases where the account does not exist or that the email/phone and password combination is wrong or that the account can only be accessed via social sign-in." | `POST /auth/v1/token?grant_type=password` |
| `signInWithOAuth({ provider: 'google', options: { redirectTo } })` | "Log in an existing user via a third-party provider. This method supports the PKCE flow." | none: builds `/auth/v1/authorize?provider=google&redirect_to=…&code_challenge=…&code_challenge_method=s256` (`skipBrowserRedirect: true` in tests) |
| `exchangeCodeForSession(code)` | PKCE step 2 (see `pkce-and-redirect-urls.md`); runs automatically with `detectSessionInUrl: true` | not in the example |
| `resetPasswordForEmail(email, { redirectTo })` | "Sends a password reset request to an email address. This method supports the PKCE flow." "@param options.redirectTo The URL to send the user to after they click the password reset link." | `POST /auth/v1/recover?redirect_to=…` |
| `updateUser({ password })` | "Updates user data for a logged in user." | `PUT /auth/v1/user` with `Authorization: Bearer <access token>` |
| `signOut({ scope })` | "There is no way to revoke a user's access token jwt until it expires." "**Warning:** the default `scope` is `'global'`. This signs the user out of **every device they are currently signed in on**". `local`: "The local session is removed first and a `SIGNED_OUT` event is fired, then the client makes a best-effort request to revoke the refresh token on the server." | `POST /auth/v1/logout?scope=local` |
| `getClaims(jwt?)` | "Extracts the JWT claims present in the access token by first verifying the JWT against the server's JSON Web Key Set endpoint `/.well-known/jwks.json` which is often cached". "If the project is not using an asymmetric JWT signing key ... it always sends a request to the Auth server". Checks signature and `exp`, **not `iss`/`aud`** (`jwts-signing-keys-jwks.md`). | not in the example |
| `getUser(jwt?)` | "This method performs a network request to the Supabase Auth server, so the returned value is authentic and can be used to base authorization rules on." | `GET /auth/v1/user` |
| `getSession()` | "This method loads values directly from the storage attached to the client. ... it's strongly advised against using this method and its results in such circumstances [cookie storage]." | none (storage read) |
| `onAuthStateChange(cb)` | "Receive a notification every time an auth event happens." Events: `INITIAL_SESSION`, `PASSWORD_RECOVERY`, `SIGNED_IN`, `SIGNED_OUT`, `TOKEN_REFRESHED`, `USER_UPDATED`, `MFA_CHALLENGE_VERIFIED`. | — |

## Data API client (postgrest-js) facts used by the guard
- "By default, retries are enabled for idempotent requests (GET, HEAD, OPTIONS) that fail with network errors or specific HTTP status codes (503, 520). Retries use exponential backoff (1s, 2s, 4s) with a maximum of 3 attempts." The guard calls `.retry(false)` so it fails closed fast.

## Beach Day rules
- Browser uses `getSession()` only to read the access token to send to our functions. Authorization decisions are made **in functions** from the verified token plus `profiles`, never from client state.
- Log out: pass `scope` explicitly. `local` (this device) matches "Log out"; offer `global` only as a separate "Sign out everywhere" if Wren and `security-engineer` want it.
