# Netlify environment variables (Free plan)

Sources (retrieved 2026-12-13):
- https://docs.netlify.com/build/environment-variables/overview/
- https://docs.netlify.com/build/environment-variables/secrets-controller/ and https://docs.netlify.com/manage/security/secret-scanning/ (secret scanning)

## Facts (copied or condensed)
- "Environment variables have a key name, scope, and one or more contextual values."
- "You can mark environment variables as `Contains secret values` for additional access restrictions and security features with our Secrets Controller."
- **Scopes** (Builds, Functions, Runtime, Post processing): "This feature is available on Pro and Enterprise plans." So it isn't on Free.
- Contextual values: "By default, environment variables have one value that is available to all deploy contexts. Alternatively, you can choose to set a different value" per context (Production, Deploy Previews, Branch deploys, Preview server, Local development).
- Precedence: a site variable beats a shared (team) variable with the same key, and the deploy-context precedence rules apply.

## From docs/03 (first research pass, same docs family)
- Set secrets in the UI, CLI or API, **not** in `netlify.toml`. `netlify.toml` values override UI values.
- Values can be up to 5,000 characters. Keys are alphanumeric plus underscore and start with a letter.

## Secret scanning (matters for the public Supabase variables)
- "If the scanning process finds secret values, it fails the build and adds the location of the secret values to the deploy log." Smart detection "automatically scans for potential secrets in your repository code and build output". `SECRETS_SCAN_OMIT_KEYS` (default empty) is "a comma separated list of key names that should **not** be scanned for".
- Consequence for D6: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are inlined into the browser bundle **by design**. If either is marked "Contains secret values", the scanner finds it in the build output and fails the build. Leave all four Supabase variables as plain (non-secret) variables. Do not add them to `SECRETS_SCAN_OMIT_KEYS`; the right fix is "not secret", because a secret flag would claim something false.
- The scanner is also a safety net for the real secrets (`ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `JOB_INVOKE_SECRET`): if one is ever inlined or committed, the build fails.

## Beach Day consequences (D4: Free plan, D6: Supabase Auth)
- With no scopes, variables are visible to the **build** as well as functions. The build must never print or embed secrets. Never use a `VITE_` prefix for a secret, because Vite inlines `VITE_*` into the browser bundle (see software-architect's Vite notes).
- Use contextual values:
  - **Production** gets `ANTHROPIC_API_KEY`, `GITHUB_TOKEN` and `JOB_INVOKE_SECRET`.
  - **Deploy Previews** get no `GITHUB_TOKEN`, so preview builds can't commit, and a separate low-budget Claude key or none.
- Mark `ANTHROPIC_API_KEY`, `GITHUB_TOKEN` and `JOB_INVOKE_SECRET` as "Contains secret values".
- D6 variables (public by design, all contexts, **not** marked secret):

| Name | Read by | Value shape |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | the Vite build (browser) | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | the Vite build (browser) | `sb_publishable_...` |
| `SUPABASE_URL` | functions (`Netlify.env.get`) | same URL |
| `SUPABASE_PUBLISHABLE_KEY` | functions | same key |

- **Never set in any context, any name:** the Supabase secret key (`sb_secret_...`) or the legacy `service_role` key. A secret key bypasses RLS (D6). The repo check `examples/01-check-netlify-toml.ts` rejects both in `netlify.toml`; the env-var UI cannot be checked by code, so the runbook has a manual "no secret or service_role variable exists" step at every token rotation and release.
- **Superseded by D6, do not create:** `CONSOLE_PASSWORD_HASH`, `SESSION_SECRET`.
- Free-plan impact: none beyond one more set of plain variables. Supabase usage (one JWKS fetch and one `profiles` read per console request) is billed on Supabase's side, not Netlify's. Nothing here needs Pro.
- Read them in functions with `Netlify.env.get("NAME")` (or `process.env.NAME`).
