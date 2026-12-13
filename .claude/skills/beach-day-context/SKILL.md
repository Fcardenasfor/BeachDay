---
name: beach-day-context
description: "Beach Day project context: what the app is, the settled decisions, where the research docs live, the team and the definition of done. Use at the start of any Beach Day task."
user-invocable: false
---

# Beach Day project context

## The product
Beach Day is a mobile-first, installable web app (PWA). Pick a South Florida beach and see whether today and the next 6 days are good beach days. Data comes from the free Open-Meteo Forecast and Marine APIs, called from the browser. The deployed app also has an **Agent Console**: a password-gated page where the lead chats with this team's agents and approves the code changes they propose.

## Decisions (do not reopen without the lead)
Full log: `docs/decisions.md`. It overrides every other doc.
- D1: a PWA on Netlify. It has a static front end and Netlify Functions for the Claude and GitHub calls. There are no other servers.
- D2: no rip-current proxy. Link to the National Weather Service Surf Zone Forecast instead.
- D3: Approve in the console commits straight to `main` (one atomic commit), which triggers a Netlify production deploy.
- D4: Netlify Free plan. There are no env-var scopes and no site password protection, and nothing may need Pro.
- D5: GitHub access uses a fine-grained PAT scoped to `fcardenasfor/beachday`, Contents read/write only.

## Where things are
| Topic | Doc |
| --- | --- |
| Scoring and Open-Meteo fields | `docs/01-beach-day-scoring.md` |
| PWA installability | `docs/02-pwa-installability.md` |
| Netlify architecture, env vars, Blobs | `docs/03-architecture.md` |
| Agent Console, security, long jobs | `docs/04-agent-console.md` |
| Testing and accessibility | `docs/05-testing-accessibility.md` |
| Team, ownership, skills | `docs/expert-roster.md` |

Read the relevant doc before acting. Cite it (file and section) in your hand-off.

## Planned repo layout
`src/app` (beach UI), `src/console` (console UI), `src/scoring` (pure scoring), `src/openmeteo` (API clients), `src/sw.ts`, `public/` (manifest, icons, `_headers`), `data/beaches.json`, `netlify/functions/` (+ `_lib/`), `scripts/build-agents.mjs`, `tests/`, `docs/`, `.claude/agents`, `.claude/skills`.

## How the team works
- The `orchestrator` assigns work, runs independent experts in parallel and routes every hand-off. Experts never call each other directly.
- Each agent edits only the paths it owns (see `docs/expert-roster.md`) or paths the orchestrator explicitly assigned for this task.
- Finish every task with a hand-off report: **Summary · Files changed · Tests run and results · Decisions or assumptions · Open issues · Needs from other experts**.

## Definition of done
1. The change matches the decisions and the owning doc. If it changes a decision or design, the doc is updated in the same change.
2. Type check, lint and the relevant tests pass. New logic has tests.
3. Accessibility (WCAG 2.2 AA) and security rules are respected. There are no secrets in code, logs or the browser.
4. The owner of every changed path has reviewed it. `security-engineer` has reviewed anything under `netlify/`, `netlify.toml`, headers, auth or GitHub code.
5. Nothing is committed or pushed unless the lead or the orchestrator asked for it.
