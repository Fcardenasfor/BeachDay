# Netlify environment variables (Free plan)

Source: https://docs.netlify.com/build/environment-variables/overview/ (retrieved 2026-12-13).

## Facts (copied or condensed)
- "Environment variables have a key name, scope, and one or more contextual values."
- "You can mark environment variables as `Contains secret values` for additional access restrictions and security features with our Secrets Controller."
- **Scopes** (Builds, Functions, Runtime, Post processing): "This feature is available on Pro and Enterprise plans." So it isn't on Free.
- Contextual values: "By default, environment variables have one value that is available to all deploy contexts. Alternatively, you can choose to set a different value" per context (Production, Deploy Previews, Branch deploys, Preview server, Local development).
- Precedence: a site variable beats a shared (team) variable with the same key, and the deploy-context precedence rules apply.

## From docs/03 (first research pass, same docs family)
- Set secrets in the UI, CLI or API, **not** in `netlify.toml`. `netlify.toml` values override UI values.
- Values can be up to 5,000 characters. Keys are alphanumeric plus underscore and start with a letter.

## Beach Day consequences (D4: Free plan)
- With no scopes, secrets are visible to the **build** as well as functions. The build must never print or embed them. Never use a `VITE_` prefix for a secret, because Vite inlines `VITE_*` into the browser bundle (see software-architect's Vite notes).
- Use contextual values:
  - **Production** gets `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `SESSION_SECRET` and `CONSOLE_PASSWORD_HASH`.
  - **Deploy Previews** get no `GITHUB_TOKEN`, so preview builds can't commit, and a separate low-budget Claude key or none.
- Mark every one as "Contains secret values".
- Read them in functions with `Netlify.env.get("NAME")` (or `process.env.NAME`).
