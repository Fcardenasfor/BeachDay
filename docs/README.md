# Beach Day — research docs

Context for the expert agent team that will build **Beach Day**: an installable, mobile-first web app (PWA) on Netlify that tells you whether today and the next six days are good beach days at South Florida beaches, using the free Open-Meteo weather and marine APIs. The deployed app also includes an **Agent Console** where the owner can chat with the project's Claude agents and approve the code changes they propose.

All findings were checked against official documentation on **2026-12-13**. Each file ends with its sources. Where a fact still needs confirming in code, the file says so.

## Index

| # | File | Answers |
| --- | --- | --- |
| 1 | [01-beach-day-scoring.md](01-beach-day-scoring.md) | The use case, candidate beaches, the Open-Meteo fields to request, Open-Meteo's terms and limits, and a sourced scoring model (safety gates + weighted comfort score). |
| 2 | [02-pwa-installability.md](02-pwa-installability.md) | What makes a PWA installable on Android and iPhone, the manifest and service worker plan, and when a native wrapper (Capacitor) would be needed. |
| 3 | [03-architecture.md](03-architecture.md) | Static Netlify site + Netlify Functions: layout, function limits, environment variables, Blobs, rate limiting, deploy pipeline. |
| 4 | [04-agent-console.md](04-agent-console.md) | Agent Console: listing `.claude/agents`, chat through a Netlify Function, propose → Approve → commit → redeploy, security (password gate, fine-grained token, path allow-list, rate limits) and long jobs within Netlify's time limits. |
| 5 | [05-testing-accessibility.md](05-testing-accessibility.md) | Test strategy (unit, contract, function, Playwright e2e) and WCAG 2.2 AA requirements with axe automation. |
| — | [decisions.md](decisions.md) | The lead's decisions (architecture, no rip-current proxy, Approve to `main`, Netlify Free, fine-grained token). These override the other docs. |
| — | [expert-roster.md](expert-roster.md) | The 13 expert agents to design, build, test, deploy and run Beach Day: one-line jobs, personas, ownership, and the shared skills matrix. |

## Key decisions (proposed)

| Topic | Decision | Why (details in) |
| --- | --- | --- |
| Weather data | Call Open-Meteo **from the browser**, cache in the service worker | No key needed; Open-Meteo rate-limits per IP and warns Netlify-hosted callers may be limited earlier (01, 03) |
| Forecast horizon | Today + 6 days | Marine API documents a maximum of 8 forecast days (01) |
| Scoring | Pure TypeScript module: safety gates (lightning, gusts, heat, big surf) then weighted comfort score; UV shown as an advisory, not a penalty | Sourced thresholds from EPA, NOAA/NWS (01) |
| Safety | Never claim to forecast rip currents; link to the NWS Surf Zone Forecast, beach flags, Healthy Beaches | Open-Meteo marine data is ~8 km and "not suitable for coastal navigation" (01) |
| App type | PWA first; Capacitor only for store listing, widgets or background features | MDN / WebKit capabilities (02) |
| Front end | Vite + TypeScript, small or no framework; hand-written service worker | Simple static build on Netlify (03) |
| Server code | Netlify Functions only for the Agent Console | Only place secrets are needed (03, 04) |
| Chat | Streaming function (60 s limit), low effort, capped tool steps | Netlify streaming limit (03, 04) |
| Long agent work | Background function (15 min) + job state in Blobs (strong consistency) + polling; idempotent for Netlify's retries | Netlify background limits (04) |
| Code changes | Agents can only *propose*; a human Approve commits (straight to `main`, D3) via the GitHub Git Data API (one atomic commit, `force: false`) → Netlify auto-deploys | Requirement + GitHub docs (04) |
| GitHub access | Fine-grained PAT: owner `fcardenasfor`, repo `beachday` only, Contents read/write, with expiry; production context only | GitHub docs (04) |
| Path control | Server-side allow-list; agents can't touch `netlify/**`, `netlify.toml`, `_headers`, `.claude/**`, `.github/**`, `package*.json`, scripts, env files | Prevents agents weakening their own guard rails (04) |
| Default model | `claude-opus-5-5`; agents may pick `sonnet` → `claude-sonnet-5-5`, `haiku` → `claude-haiku-5-5`, `fable` → `claude-fable-5-2` | Claude Models overview (04) |

## Decisions made by the lead

Recorded in [decisions.md](decisions.md). That file overrides anything else in these docs.

- **D1:** a PWA on Netlify. It has a static front end and Netlify Functions for the Claude and GitHub calls. There are no other servers.
- **D2:** no rip-current proxy. The app links to the National Weather Service instead.
- **D3:** Approve commits straight to `main`.
- **D4:** stay on the Netlify Free plan for now.
- **D5:** use a fine-grained personal access token for GitHub.

Still open: the final beach list, the monthly Claude spend ceiling, and whether Beach Day stays non-commercial.

## Spikes to run first

1. Fetch both Open-Meteo endpoints for every beach; confirm sea grid cells, units, CORS, the marine `forecast_days` maximum.
2. Deploy a hello-world streaming function and a background function on the real Netlify plan; measure the actual streaming time limit (docs disagree: 60 s vs. an older 10 s statement).
3. Add a custom `personality:` field to one agent file and run `claude plugin validate .claude/agents`.
4. Commit one file to a throwaway branch with the fine-grained token through the Git Data API.

## Research method

Official docs read: Open-Meteo forecast and marine API docs and terms; MDN PWA guides (installability, manifest, offline/background); WebKit's iOS 16.4 web-app announcement; Capacitor docs; Netlify docs (functions overview, API reference, configuration/limits, background functions, environment variables, Blobs, rate limiting, build hooks, password protection); Claude API docs (models overview, tool use, streaming) and Claude Code's subagent docs; GitHub REST docs (repository contents, Git trees, fine-grained personal access tokens); EPA, NOAA/NWS, Florida DEP and Florida DOH pages for scoring thresholds; W3C WCAG 2.2 and Playwright's accessibility-testing guide.
