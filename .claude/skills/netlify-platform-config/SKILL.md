---
name: netlify-platform-config
description: "Netlify platform configuration for Beach Day on the Free plan: netlify.toml, build settings, deploy contexts, environment variables and secrets, Netlify Blobs stores and consistency, _headers and CSP, redirects, build hooks, deploys and rollbacks. Use when changing build or deploy setup, env vars, Blobs usage or headers."
user-invocable: false
---

# Netlify platform configuration

Design: `docs/03-architecture.md`. Plan: **Free (D4)**.

## netlify.toml (owned by `netlify-engineer`; reviewed by `security-engineer`)
```toml
[build]
  command = "node scripts/build-agents.mjs && npm run build"
  publish = "dist"
[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
  included_files = ["netlify/functions/_generated/**"]
```
Values in `netlify.toml` override UI values. **Never put secrets in it.**

## Headers (`public/_headers` or `[[headers]]`)
- `/manifest.webmanifest` → `Content-Type: application/manifest+json`.
- All pages: `Content-Security-Policy: default-src 'self'; connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`, plus `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff` and `Permissions-Policy` that disables unused features.
- Hashed assets get long cache headers. `sw.js` and HTML get `no-cache`.

## Environment variables (set in the UI or CLI, marked secret)
| Name | Contexts |
| --- | --- |
| `ANTHROPIC_API_KEY` | production (optionally a separate low-budget key for previews) |
| `GITHUB_TOKEN` | **production only**. Previews must never be able to commit |
| `GITHUB_REPO=fcardenasfor/beachday`, `GITHUB_BRANCH=main` | all |
| `CONSOLE_PASSWORD_HASH`, `SESSION_SECRET`, `JOB_INVOKE_SECRET` | production |
| `DAILY_REQUEST_BUDGET` | all |
- **Free plan: no env-var scopes**, so secrets are also visible during the build. The build must never print or bundle them. Never create `VITE_`-prefixed secrets (Vite inlines `VITE_*` into the client). Deploy-context values: confirm they're available on the plan in the UI. If not, keep previews disabled for console secrets.
- Values are limited to 5,000 characters.

## Netlify Blobs
- Stores: `sessions`, `jobs`, `proposals`, `counters` via `getStore(name)`. Use `getDeployStore` only for per-deploy data.
- Default consistency is **eventual** (updates may take up to 60 s to show). Use `getStore({ name, consistency: "strong" })` for jobs, proposals and counters.
- Use conditional writes for state transitions: `setJSON(key, value, { onlyIfMatch: etag })` or `{ onlyIfNew: true }`. Approve uses this to prevent double commits.
- Keep values small. Never store secrets or raw tokens.

## Deploys
- Pushing to `main` triggers a production deploy, and that includes **console Approve commits (D3)**.
- Deploy Previews build PRs (no `GITHUB_TOKEN`) and run Playwright and axe against the preview URL.
- Rollback: Netlify UI → Deploys → "Publish deploy" on the last good deploy, then a revert commit on `main`.
- Build hooks are optional (for a manual rebuild). Keep the hook URL secret.
- Watch the Free-plan usage (function calls, bandwidth, build minutes) in the dashboard, and report trends to the orchestrator.
