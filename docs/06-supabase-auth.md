# 06 — Supabase Auth set-up runbook (D6)

Owner: `supabase-auth-engineer`. Reviewer: `security-engineer` (always). Written 2026-12-13 for decision D6 in [decisions.md](decisions.md).

This runbook is for **the lead**. Agents never touch a live Supabase project, Google Cloud project or Netlify site settings. They write and review this page, and the lead carries out the steps. Do the steps in order. Each step names the knowledge note it rests on.

**Citations.** `K:<note>` means `knowledge/supabase-auth-engineer/docs/<note>.md`. `K:ex01`, `K:ex02` and `K:ex03` are the run-tested examples in `knowledge/supabase-auth-engineer/examples/` (`01-profiles-rls/`, `02-auth-guard/`, `03-supabase-js-auth.test.ts`). Three steps also rest on official pages that are **not yet in the knowledge folder**. They are marked **[source not in K]** and listed under §11.

**Placeholders only.** Never replace these with real values in this file, in the repo or in a log:

| Placeholder | Meaning |
| --- | --- |
| `<project-ref>` | Supabase project reference (the subdomain of `https://<project-ref>.supabase.co`) |
| `<production-site>` | Production host, for example the Netlify site's custom domain or `<netlify-site-name>.netlify.app` |
| `<netlify-site-name>` | The Netlify site name |
| `<vite-port>` | Local dev port (Vite or `netlify dev`) |
| `<lead-email>` | The lead's sign-in address. Type it only into the SQL editor, never into a file |
| `<user-uuid>` | A user's id from `auth.users` |

---

## 0. Decisions the lead makes first (decisions.md "Still open" 4)

| # | Decision | Default this runbook assumes | Why it matters |
| --- | --- | --- | --- |
| L1 | Supabase region and plan | Region near South Florida users; Free plan | Leaked-password protection is Pro and above only (`K:password-auth-and-reset`) |
| L2 | Email confirmation | **On** (D6) | Hosted projects have it on by default (`K:password-auth-and-reset`) |
| L3 | Auth email sender (custom SMTP) | Custom SMTP before real users sign up | The built-in sender only delivers to the project's team members and has a low hourly limit (§3.3) |
| L4 | Google consent screen: app name, support email, publishing status | Lead's choice | Users see it on every Google sign-in (`K:google-oauth-client-setup`, `K:login-with-google`) |
| L5 | Who is the first `super_admin` | The lead | §8 |
| L6 | Forecast app usable while signed out | Yes; login only for the console | Assumed in the plan; Wren's flows follow it |
| S1 | Auth on Netlify deploy previews | **Pending security decision** | §4.2 |

---

## 1. Create the project and collect the two public values

1. Create the Supabase project (region and plan from L1). Keep the default access-token expiry of **1 hour**: "Most applications should use the default expiration time of 1 hour" (`K:auth-overview-and-sessions`).
2. Open **Settings → API Keys**. Copy:
   - the **project URL**, `https://<project-ref>.supabase.co`
   - the **publishable key**, `sb_publishable_...`

   The publishable key is "Safe to expose online"; it "only reaches what Row Level Security allows" (`K:api-keys`).
3. **Do not copy, reveal or create a secret key (`sb_secret_...`), and do not use the legacy `anon` or `service_role` keys.** D6: they "are never used anywhere". A secret key "bypasses Row Level Security" (`K:api-keys`). If a tool, tutorial or AI assistant asks for a long key starting with `eyJ`, it was written for the legacy keys (`K:api-keys`). The function guard refuses any key that is not `sb_publishable_...` at start-up (`K:ex02`, `assertPublishableKey`).

## 2. Netlify environment variables

Set these four in **Netlify → Site configuration → Environment variables**. `netlify-engineer` owns the env-var list in `docs/03-architecture.md`. All four values are public by design (`K:api-keys`, "Beach Day rules (D6)").

| Variable | Value | Read by |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` | Browser bundle (supabase-js) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` | Browser bundle (supabase-js) |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` | Netlify Functions (guard: issuer, JWKS URL, role lookup) |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` | Netlify Functions (role lookup `apikey` header) |

Rules:
- There is **no** `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` or JWT secret variable. If one ever appears in Netlify, treat it as a leak (§9.2). On the Free plan every variable is visible to the build as well as to functions (D4), so a secret there would be one `VITE_` prefix away from the browser (`K:api-keys`: "Never prefix these, or your bundler will ship the key").
- The Google client ID and secret are **not** Netlify variables (§5.4).

## 3. Email provider, confirmation, passwords and SMTP

### 3.1 Email provider and confirmation
1. **Authentication → Sign In / Providers → Email**: enabled ("Email authentication is enabled by default", `K:password-auth-and-reset`).
2. **Confirm email: on** (L2, D6). "Users will need to confirm their email address before signing in for the first time" (`K:password-auth-and-reset`). With it on, `signUp` returns no session until the link is clicked (`K:supabase-js-auth-reference`, `signUp`; proved in `K:ex03`).

### 3.2 Password rules
1. Minimum password length **at least 8**: "Anything less than 8 characters is not recommended" (`K:password-auth-and-reset`). The lead may choose longer.
2. Leaked-password protection (HaveIBeenPwned) only if the plan allows it (Pro and above, `K:password-auth-and-reset`). On Free, note it as accepted risk for `security-engineer`.
3. Do not add CAPTCHA-style puzzles. WCAG 2.2 3.3.8 (skill `supabase-auth`, "UX and copy rules"). Any bot protection is a separate `security-engineer` + Wren decision.

### 3.3 Auth email sender: custom SMTP (lead decision L3)
The knowledge folder records the SMTP page as **not read** (`K:sources-not-fetched`). The facts below come from the official page, fetched from the docs repo for this runbook on 2026-12-13 **[source not in K]**: https://supabase.com/docs/guides/auth/auth-smtp.
- Without custom SMTP, "Supabase Auth will refuse to deliver messages to addresses that are not part of the project's team", the hourly limit is low and "the same on every plan", and there is no SLA. It is "not meant for production use".
- Custom SMTP works on the Free Plan. Set it in **Authentication → Emails → SMTP Settings**: host, port, user, password and a From address such as `no-reply@<your-domain>`. Configure DKIM, DMARC and SPF for the sending domain with the provider.
- After enabling it in the Dashboard, the email rate limit is 30 per hour until changed (**Authentication → Rate Limits**).
- The SMTP password lives only in the Supabase dashboard. It never goes in the repo, Netlify or the browser.

Until L3 is decided, sign-up and reset emails reach only the lead's own team address, which is enough for §8.

## 4. Site URL and redirect allow-list

Source for this whole section: `K:pkce-and-redirect-urls`. Open **Authentication → URL Configuration**.

### 4.1 Production (do now)
| Setting | Value |
| --- | --- |
| Site URL | `https://<production-site>` (exact; change it away from `http://localhost:3000`: "This setting is critical for email confirmations and password resets") |
| Redirect URLs | `https://<production-site>/auth/callback` |
| | `https://<production-site>/auth/reset` |

- Use exact paths in production: "we recommend setting the exact redirect URL path for your site URL in production" (`K:pkce-and-redirect-urls`).
- What each path is for: `/auth/callback` receives sign-up confirmation and Google sign-in; `/auth/reset` receives the password-reset link and then calls `updateUser({ password })` (`K:password-auth-and-reset`, `K:supabase-js-auth-reference`).
- If a `redirectTo` is not on this list, Supabase "uses a fallback": the sending site's root if it is allowed, "Otherwise, it's your Site URL" (`K:pkce-and-redirect-urls`, `K:login-with-google`). A wrong list fails safe but sends users to the wrong page, so test each flow after any change (§10).

### 4.2 Netlify deploy previews: **pending security decision (S1)**
Do **not** add a preview pattern until `security-engineer` approves it in writing.

- Candidate patterns. In Supabase globs, `*` matches non-separator characters and `**` matches anything; `.` and `/` are separators (`K:pkce-and-redirect-urls`).
  - Supabase's Netlify guidance: `https://**--<netlify-site-name>.netlify.app/**`. This also matches **branch deploys** (`<branch>--<netlify-site-name>`).
  - Narrower, previews only: `https://deploy-preview-*--<netlify-site-name>.netlify.app/**`.
- Trade-off for `security-engineer` (`K:pkce-and-redirect-urls`): any matching preview can receive auth redirects, and a hostile preview could capture a code meant for it. Mitigations already in place: the PKCE code is single-use, valid 5 minutes, and useless without the verifier held by the browser that started the flow (`K:ex03`). Previews never get `GITHUB_TOKEN` (D5), and Approve needs `super_admin`. Option: no auth on previews at all (e2e uses mocked `/auth/v1/*`, `docs/05-testing-accessibility.md`).
- Google needs no change for previews. Its redirect goes to Supabase, not to Netlify, and Google forbids wildcards anyway (`K:google-oauth-client-setup`).

### 4.3 Local development (optional)
- Add `http://localhost:<vite-port>/**` only while developing against this project; remove it when not needed (`K:pkce-and-redirect-urls`, table "Beach Day settings").

## 5. Google sign-in (Google Cloud side, then Supabase side)

### 5.1 Consent screen / Google Auth Platform (lead decision L4)
1. In Google Cloud, use a project for Beach Day. Open the **Google Auth Platform** and set **Branding** (app name, support email, logo), **Audience** (publishing status) and **Data Access (Scopes)** (`K:login-with-google`, `K:google-oauth-client-setup`: "You will be prompted to register your application to use Google Auth ... This is required before creating a client").
2. Scopes: `openid` (add manually), `.../auth/userinfo.email` and `.../auth/userinfo.profile` (added by default) (`K:login-with-google`). Request nothing else.
3. Without a Supabase custom domain, users see `<project-ref>.supabase.co` on the Google screen (`K:login-with-google`). Whether to add one is a lead decision.

The Google branding and verification pages were not fetched (`K:sources-not-fetched`). Re-check them before publishing the consent screen.

### 5.2 Create the OAuth client
1. **Clients → Create client**, type **Web application** (`K:login-with-google`, `K:google-oauth-client-setup`).
2. **Authorized JavaScript origins:** `https://<production-site>` only. No path and no wildcard is allowed (`K:google-oauth-client-setup`). Add `http://localhost:<vite-port>` only while developing and remove it for production (`K:login-with-google`).
3. **Authorized redirect URIs:** exactly one entry:
   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```
   Copy it from the Google provider page in the Supabase dashboard. It must match exactly, including scheme, case and trailing slash, or Google returns `redirect_uri_mismatch`. Google allows no wildcards (`K:google-oauth-client-setup`, `K:login-with-google`).
4. Click **Create**. "Your application's client secret will only be shown after you create the client" (`K:google-oauth-client-setup`).

### 5.3 Paste into Supabase
1. **Authentication → Sign In / Providers → Google**: enable it and paste the **Client ID** and **Client Secret** (`K:login-with-google`: "Add these values to the Google provider page on the Dashboard").

### 5.4 Where the Google secret may live
- **Only in the Supabase dashboard.** Never in the repo, Netlify env vars, the browser, chat or a log (`K:login-with-google`, "Beach Day rules"). Supabase Auth is the private client; our browser code is a public client and holds no Google secret (`K:google-oauth-client-setup`).

## 6. Asymmetric JWT signing keys (the JWKS endpoint)

The function guard verifies access tokens with jose against the project JWKS and accepts only `ES256` or `RS256`; HS256 (the legacy shared secret) and `alg: none` get 401 (`K:jwts-signing-keys-jwks`, `K:ex02`). So **asymmetric signing keys must be in use before the console functions go live.**

1. Open **Settings → JWT Keys** (JWT signing keys). If the project still uses the legacy JWT secret, click **Migrate JWT secret**. This creates a **standby** asymmetric key without downtime (signing-keys page, `K:jwts-signing-keys-jwks` source list).
2. Choose **ES256** (NIST P-256) for the key: "We recommend using the P-256 elliptic curve instead" (`K:jwts-signing-keys-jwks`).
3. Click **Rotate keys** so new access tokens are signed with the asymmetric key. "Non-expired access tokens will remain to be accepted, so no users will be forcefully signed out" (signing-keys page **[source not in K]**: https://supabase.com/docs/guides/auth/signing-keys).
4. Check the endpoint from any terminal. It is public and needs no key:
   ```
   curl -s https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json
   ```
   Expect a `keys` array with an `"alg": "ES256"` entry. An empty list means asymmetric keys are not in use yet: "this endpoint does not return any keys if you are not using asymmetric JWT signing keys" (`K:jwts-signing-keys-jwks`).
5. With a 1-hour token expiry, wait **at least 1 hour 15 minutes** after the rotation before revoking the legacy JWT secret (now under "Previously used") (signing-keys page **[source not in K]**). Revoking it is recommended because nothing in Beach Day uses it.

Caching note for `security-engineer`: Supabase's edge caches the JWKS for 10 minutes and client libraries may cache it for another 10 (`K:jwts-signing-keys-jwks`). jose's remote JWKS set also keeps keys in memory in a warm function instance. That is an open approval item (§11).

## 7. The `profiles` migration

**Reviewed source:** `knowledge/supabase-auth-engineer/examples/01-profiles-rls/01-profiles.sql`. It passes 13 SQL tests on PGlite and on a native Postgres 16, plus mutation checks that inject the two classic mistakes and confirm the suite catches them (`K:ex01`, `K:managing-user-data`, `K:row-level-security`). The production migration will be the same SQL at `supabase/migrations/<timestamp>_profiles.sql`. Until that file exists and `security-engineer` has approved it, the example file is the source of truth. Apply nothing else.

What it creates, for the lead to recognise:
- `public.profiles (id uuid pk → auth.users on delete cascade, role text not null default 'user' check (role in ('user','super_admin')), created_at, updated_at)`.
- RLS on. `revoke all ... from public, anon, authenticated; grant select ... to authenticated;` ("Adding policies doesn't remove them", `K:row-level-security`).
- One policy: select own row, `to authenticated using ((select auth.uid()) = id)`.
- **No** insert, update or delete grant or policy for `anon` or `authenticated`. Do not copy the Supabase docs' "users can update their own profile" policy: it would let a user make themselves `super_admin` (`K:managing-user-data`).
- Trigger `on_auth_user_created` → `public.handle_new_user()`, `security definer set search_path = ''`, inserts only `id`, so every new user starts as `user` and nothing from `raw_user_meta_data` is copied (`K:managing-user-data`, `K:row-level-security`).

Steps:
1. Run it **after** §1 and **before** anyone signs up. The trigger only creates rows for users created after it exists. A user created earlier has no profile row and gets 403, which fails safe.
2. Open **SQL Editor → New query**, paste the whole file, and run it once. The SQL editor runs as the database owner (`K:managing-user-data`).
3. Verify it with this read-only query. Every column must be `true`. These are the catalog checks from `K:ex01`.
   ```sql
   select
     (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass)                              as rls_on,
     (select count(*) = 1 from pg_policies where schemaname = 'public' and tablename = 'profiles')               as one_policy,
     (select bool_and(cmd = 'SELECT') from pg_policies where schemaname = 'public' and tablename = 'profiles')   as select_only_policy,
     (select prosecdef from pg_proc where oid = 'public.handle_new_user'::regproc)                                as trigger_is_security_definer,
     not has_table_privilege('authenticated', 'public.profiles', 'INSERT')
       and not has_table_privilege('authenticated', 'public.profiles', 'UPDATE')
       and not has_table_privilege('authenticated', 'public.profiles', 'DELETE')
       and not has_table_privilege('anon', 'public.profiles', 'SELECT')                                          as grants_select_only;
   ```
4. If the SQL fails partway, stop and send the error text (no keys, no emails) to `supabase-auth-engineer` through the orchestrator. A broken trigger blocks every sign-up with "Database error saving new user" (`K:managing-user-data`).

## 8. The first `super_admin`

Only the database owner, which means the lead in the SQL editor, ever changes a role. No function, API route or console tool can (`K:managing-user-data`, `K:row-level-security`, D6).

1. Sign up in the deployed app with `<lead-email>` (email and password, or Continue with Google), and confirm the email if asked.
2. In **SQL Editor**, find your user id:
   ```sql
   select id, email, created_at from auth.users where email = '<lead-email>';
   ```
   You can also copy the id from **Authentication → Users**. Check that a profile row exists for it:
   ```sql
   select id, role from public.profiles where id = '<user-uuid>';   -- expect one row, role = 'user'
   ```
3. Promote. This is the exact statement:
   ```sql
   update public.profiles set role = 'super_admin' where id = '<user-uuid>';
   ```
   The editor must report **1 row** affected. This step is proved by the "runbook step" test in `K:ex01` (`02-rls-tests.sql`). `K:managing-user-data` also records an equivalent form that matches on `email`. Prefer the `id` form above, because you can see the row before you change it.
4. Confirm there is exactly one admin:
   ```sql
   select id, role, updated_at from public.profiles where role = 'super_admin';
   ```
5. Sign in to the console. The guard reads the role on every request, so no sign-out is needed (`K:jwts-signing-keys-jwks`, "Beach Day rules (D6)"; `K:ex02`).

Never paste `<lead-email>` or `<user-uuid>` values into the repo, chat with agents, issues or commit messages. Approve records the user id in the commit message, never the email (D6).

## 9. Ongoing operations

### 9.1 Demote or remove a `super_admin`
1. In **SQL Editor**:
   ```sql
   update public.profiles set role = 'user' where id = '<user-uuid>';
   ```
2. It takes effect on that user's **next request**. Functions read the role from `profiles` on every request and cache nothing, and the guard test "demotion applies on the next call" proves it (`K:ex02`, skill `supabase-jwt-verification`).
3. Their access token stays valid until `exp` (at most 1 hour). "There is no way to revoke a user's access token jwt until it expires" (`K:supabase-js-auth-reference`, `signOut`). That token now gets 403, because the role check fails.
4. To remove the account entirely, delete the user in **Authentication → Users**. The profile row goes with it (`on delete cascade`, proved in `K:ex01`).
5. Promoting a second admin uses the same statement as §8.3. Keep the number of `super_admin` rows minimal.

### 9.2 If something leaks
| What leaked | Severity | Steps | Source |
| --- | --- | --- | --- |
| Publishable key | None by design ("Safe to expose online") | No action needed. RLS limits it to what `authenticated`/`anon` may do. If abuse appears, create a new publishable key, update the four Netlify variables (§2), redeploy, then delete the old key in **Settings → API Keys** | `K:api-keys`; key replacement steps **[source not in K]** |
| A secret key or legacy `service_role` key found **anywhere** (repo, Netlify, logs, chat) | Critical: bypasses RLS, so anyone holding it can make themselves `super_admin` | 1. Fix the cause. 2. In **Settings → API Keys**, delete the secret key, or **deactivate the legacy keys** (this retires both legacy `anon` and `service_role`). 3. Remove the variable from Netlify. 4. Audit roles: `select id, role, updated_at from public.profiles where role = 'super_admin';` and demote anyone unexpected (§9.1). 5. Tell `security-engineer`. Do **not** create a replacement secret key: Beach Day needs none | `K:api-keys`; https://supabase.com/docs/guides/security/rotate-leaked-api-keys **[source not in K]** |
| Legacy JWT secret | High: can mint tokens if still trusted | Revoke it under **JWT Keys → Previously used** (§6.5). During an incident, revoke immediately | `K:jwts-signing-keys-jwks`; signing-keys page **[source not in K]** |
| Suspected signing-key compromise | High | Create a new standby key, **Rotate keys**, then revoke the old key. The private key of an asymmetric key can't be exported from Supabase. Function instances may trust the old key for up to about 20 minutes through the JWKS caches. If that is unacceptable, redeploy the functions to drop the warm caches | `K:jwts-signing-keys-jwks` (caching); signing-keys page **[source not in K]** |
| A `super_admin`'s access token, password or Google account | High: malicious commits to `main` (D3) | 1. Demote now (§9.1). It applies on the next request, while the token stays valid for up to 1 hour. 2. Reset the password or secure the Google account. 3. Review recent commits and use Netlify "publish previous deploy" plus a revert commit (D3). 4. Re-promote only after the cause is fixed | `K:supabase-js-auth-reference` (`signOut`), `K:ex02` |
| Google client secret | Medium: lets someone impersonate the app to Google | Create a new secret for the client in Google Cloud, paste it into the Supabase Google provider page, then delete the old one | `K:google-oauth-client-setup`, `K:login-with-google`; Google's rotation steps **[source not in K]** |
| SMTP password | Medium: spoofed auth emails | Rotate it with the email provider and update **SMTP Settings** | §3.3 **[source not in K]** |
| `GITHUB_TOKEN` (PAT) | Critical | Not covered here: D5 rotation runbook (`netlify-engineer`, `security-engineer`) | D5 |

### 9.3 Routine rotation
- **Signing keys:** rotate at least once a year ("It is always prudent to rotate signing keys at least once a year"). Create a standby key, wait for caches (about 20 minutes, `K:jwts-signing-keys-jwks`), **Rotate keys**, then revoke the previous key after 1 hour 15 minutes (signing-keys page **[source not in K]**).
- **Legacy keys:** once nothing uses them (Beach Day never does), deactivate the legacy `anon` and `service_role` keys in **Settings → API Keys**. "Creating publishable and secret keys doesn't revoke your legacy keys" (`K:api-keys`). This is a recommendation, pending `security-engineer` sign-off.
- **Google client secret, SMTP password:** follow the lead's normal credential rotation schedule (table above).

## 10. App configuration that depends on these settings (for `frontend-engineer` and the guard)

These are not dashboard steps. They have to match §4 to §6, or the flows break.

- Browser client (`src/auth/**`, owned by `supabase-auth-engineer`):
  ```ts
  createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: true },
  });
  ```
  `flowType: 'pkce'` is required: supabase-js "defaults to the implicit flow" (`K:login-with-google`, `K:supabase-js-auth-reference`). `K:ex03` proves that the implicit default sends no `code_challenge` and that only the publishable key is ever sent.
- Redirect targets must be exactly the §4.1 URLs: `signUp(... { emailRedirectTo: <site>/auth/callback })`, `signInWithOAuth({ provider: 'google', options: { redirectTo: <site>/auth/callback } })`, `resetPasswordForEmail(email, { redirectTo: <site>/auth/reset })` (`K:supabase-js-auth-reference`, `K:pkce-and-redirect-urls`).
- Log out with `signOut({ scope: 'local' })`. The default `global` signs out every device (`K:supabase-js-auth-reference`).
- Guard (`netlify/functions/_shared/auth.*`): issuer `<SUPABASE_URL>/auth/v1`, audience `authenticated`, JWKS `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`, algorithms `ES256`/`RS256`, then the role lookup with `apikey: <SUPABASE_PUBLISHABLE_KEY>` and the caller's Bearer token (`K:ex02`, `K:jwts-signing-keys-jwks`, `K:api-keys`).
- CSP `connect-src` must include `https://<project-ref>.supabase.co` (`netlify-engineer`, skill `supabase-auth`).

### Smoke test after any settings change (lead, on production)
1. Sign up with a new address you control. A confirmation email arrives, and the link lands on `/auth/callback` signed in.
2. Log out, then log in with the password.
3. Use forgot password. The email link lands on `/auth/reset`, a new password saves, and the new password works.
4. Continue with Google lands on `/auth/callback` signed in.
5. As that non-admin user, the Agents page shows "You don't have access" (403), not a login loop.
6. As the `super_admin`, the console opens. Then delete the test user (§9.1.4).

## 11. Open items

1. **Pending security decision S1:** auth on Netlify deploy previews (§4.2), including which pattern to use.
2. **Pending `security-engineer` approval:** jose's in-memory JWKS cache in warm function instances (`K:jwts-signing-keys-jwks`); deactivating the legacy keys and revoking the legacy JWT secret at set-up (§6.5, §9.3); leaked-password protection unavailable on Free (§3.2).
3. **Lead decisions L1 to L6** (§0).
4. **Sources not in the knowledge folder** (fetched for this runbook on 2026-12-13 from `raw.githubusercontent.com/supabase/supabase/master/apps/docs/content/guides/...`; `agent-builder` should add notes): `auth/auth-smtp.mdx`, `auth/signing-keys.mdx` (rotation and revocation steps), `security/rotate-leaked-api-keys.mdx`. Still not fetched: Google consent-screen, branding and verification pages, and Google's client-secret rotation steps.
5. **Unverified:** whether Google enforces Authorized JavaScript origins for the redirect flow through Supabase (`K:google-oauth-client-setup`). Re-check if `origin_mismatch` appears.
6. Dashboard menu labels (for example "JWT Keys", "Sign In / Providers", "URL Configuration") follow the docs as read on 2026-12-13 and may move. The settings themselves are what matter.
