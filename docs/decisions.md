# Beach Day — decision log

Decisions made by the project lead. They override any earlier text in docs 01–05 or the roster that says otherwise. Agents: read this file before proposing alternatives. Reopen a decision only by asking the lead through the orchestrator.

| # | Date | Decision | Consequences |
| --- | --- | --- | --- |
| D1 | 2026-12-13 | **Architecture:** Beach Day is a PWA on Netlify. It has a static front end and Netlify Functions for the Claude and GitHub calls. There are no other servers. | No databases, VMs, containers or third-party back ends. State the console needs lives in Netlify Blobs. Open-Meteo is called from the browser ([03](03-architecture.md)). |
| D2 | 2026-12-13 | **No rip-current proxy.** The app does not estimate rip-current risk from waves, swell or wind. It links to the National Weather Service instead. | The scoring module has no rip-current score, label or icon. Wave height feeds only the "surf roughness" sub-score and the big-surf gate. Every beach screen shows a link to the NWS Miami Surf Zone Forecast (official rip-current risk), plus beach-flag and Healthy Beaches links ([01](01-beach-day-scoring.md) §3.1, §3.4). |
| D3 | 2026-12-13 | **Approve commits straight to `main`.** | One atomic commit via the Git Data API on `main` (`force: false`). Netlify then deploys production. There is no PR or Deploy Preview step in the console flow. `main` must not have branch protection that requires pull requests, or approved commits will fail. The PR variant in [04](04-agent-console.md) is kept only as a documented fallback. Because there is no preview gate, the pre-approve checks matter more: a diff view, the path allow-list, the secret scan and the size limits. Rollback is a Netlify "publish previous deploy" plus a revert commit. |
| D4 | 2026-12-13 | **Stay on the Netlify Free plan for now.** | Available on Free: Functions (including streaming), background functions (up to 15 min), Blobs, and `rateLimit` in function code. Not available on Free: **env-var scopes** and **site password protection**. So secrets are visible to the build as well as to functions: the build must never print or bundle them, and no `VITE_`-prefixed secret may ever exist. The console password gate is implemented in our functions. Watch the plan's monthly usage limits (function calls, bandwidth, build minutes) in the Netlify dashboard. Agents must not design features that need Pro. |
| D5 | 2026-12-13 | **GitHub access uses a fine-grained personal access token**, not a GitHub App. | Token settings: owner `fcardenasfor`, repository access only `beachday`, **Contents: read and write** only (no Pull requests, no Workflows), with an expiry (about 90 days) and a rotation reminder. Store it as `GITHUB_TOKEN` in Netlify, marked secret, set for the production context only. Commits are attributed to the token owner and stop working if the token expires; rotating it is a runbook task for `netlify-engineer` and `security-engineer`. |

## Still open

1. Final beach list and exact coordinates (`beach-scoring-analyst`).
2. Monthly Claude spend ceiling, which sets `DAILY_REQUEST_BUDGET` and the Anthropic workspace spend limit.
3. Whether Beach Day stays non-commercial. The free Open-Meteo API requires it.
