# Beach Day — guide for Claude Code

Beach Day is an installable web app (PWA) on Netlify. You pick a South Florida beach and see whether today and the next 6 days are good beach days. Data comes from the free Open-Meteo Forecast and Marine APIs. Users log in with Supabase Auth. The deployed app includes an **Agent Console** where the project lead (a `super_admin`) chats with this team's agents and approves the code changes they propose.

## Read first
- `docs/decisions.md`: the lead's decisions. They override everything else. In short:
  - **D1:** a static front end plus Netlify Functions for the Claude and GitHub calls, and no other servers.
  - **D2:** no rip-current proxy. Link to the National Weather Service instead.
  - **D3:** Approve commits straight to `main`.
  - **D4:** Netlify Free plan.
  - **D5:** a fine-grained personal access token for GitHub.
  - **D6:** Supabase Auth (email and password, or Google) and a `profiles.role`. Only `super_admin` can use the Agent Console. Every function checks the token and the role on every request. Only the publishable key is used, never the secret or `service_role` key.
- `docs/README.md`: the index of the research docs (scoring, PWA, architecture, Agent Console, testing and accessibility).
- `docs/expert-roster.md`: roles, file ownership, skills and phase gates.
- `docs/agent-brains.md`: each agent's brain (identity, mission, inputs, decision rules, hard rules, outputs, reviewers, done-when).

## Knowledge folders
Every agent has `knowledge/<agent-name>/`:
- `docs/` holds reference notes taken from the official documentation, each with its source link.
- `examples/` holds two or three small worked examples that were run and pass.

Each agent file has a **Before you answer** section: read every file in your knowledge folder first and prefer it over memory. `docs/decisions.md` still wins. Run all the examples with `cd knowledge && npm install && npm run verify`. `knowledge/README.md` is the index. `agent-builder` owns `knowledge/**`.

## The team
The team is 14 project subagents in `.claude/agents/`. They share 26 project skills in `.claude/skills/<name>/SKILL.md`. Each agent preloads its skills through the `skills:` field in its frontmatter.

| Agent | Job |
| --- | --- |
| `orchestrator` | Runs the team: plans, dispatches, routes hand-offs, enforces gates, reports to the lead |
| `agent-builder` | Meta agent: builds, evaluates and improves the agents and skills |
| `software-architect` | System design, module boundaries, shared types, ADRs |
| `open-meteo-integration` | Open-Meteo Forecast and Marine clients, schemas, fixtures, caching, attribution |
| `beach-scoring-analyst` | Scoring model, sourced thresholds, verdict and safety wording, beach list |
| `pwa-mobile-engineer` | Manifest, icons, service worker, offline, install on iPhone and Android |
| `frontend-engineer` | App and console screens, design tokens, performance, accessible markup |
| `ui-designer-apple-liquid-glass` (**Sable**) | Liquid Glass-style visual language, tokens and component specs |
| `ux-designer-apple-hig` (**Wren**) | Flows, information architecture, UI copy and accessible UX, following Apple's HIG |
| `security-engineer` | Threat model and controls. Reviews all function, config, header, auth and GitHub changes |
| `agent-console-engineer` | Console back end in Netlify Functions: Claude chat, proposals, Approve → commit, long jobs |
| `netlify-engineer` | `netlify.toml`, env vars, Blobs, headers and CSP, deploys, rollbacks, CI |
| `qa-engineer` | Test strategy, Vitest and Playwright suites, axe scans, device checklists, release sign-off |
| `supabase-auth-engineer` | Supabase Auth (D6): login flows, `profiles` role and RLS, the shared function auth guard, the Supabase set-up runbook |

## How the team works
- **The orchestrator runs the team.** For any multi-step goal, start a session as the orchestrator with `claude --agent orchestrator`. It writes the plan in `docs/plan/`. Delegating the goal to the `orchestrator` subagent works only when subagent nesting is on (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` 2 or more). With nesting off (`1`), a delegated orchestrator has no Agent tool: it writes the plan and briefs, and the main session dispatches them itself.
- **The orchestrator runs experts in parallel.** It starts every task whose dependencies are met at the same time, as several Agent tool calls in one message. Parallel tasks get disjoint file paths. Tasks that need the same file, or each other's output, run in sequence.
- **Agents hand work to each other through the orchestrator.** Experts can't spawn or message other agents: their frontmatter has `disallowedTools: Agent`, and the designers have no Agent tool at all. Each expert ends its task with a hand-off report: Summary · Files changed · Tests run · Decisions and assumptions · Open issues · Needs from other experts. The orchestrator checks it, forwards questions and outputs to the next expert, and sends results for review.
- **Ownership:** each agent edits only the paths it owns (`docs/expert-roster.md` §1) or paths the orchestrator assigned in its brief.
- **Reviews:**
  - The owner of every changed path reviews the change.
  - `security-engineer` reviews anything under `netlify/`, `netlify.toml`, `public/_headers`, `supabase/`, auth or GitHub code, and every `supabase-auth-engineer` change.
  - `qa-engineer` confirms the tests.
- **Changing the team:** only `agent-builder` edits `.claude/agents/` and `.claude/skills/`, and only in Claude Code sessions with human review. It keeps `docs/expert-roster.md` in step. The Agent Console can never write `.claude/**`.

## Rules for everyone
- Follow `docs/decisions.md`. Raise disagreements with the lead through the orchestrator; never work around a decision.
- Don't put secrets in code, logs, fixtures, docs or the browser. The Claude and GitHub calls happen only in Netlify Functions, with keys in Netlify env vars. Never use the Supabase secret key or the legacy `service_role` key anywhere (D6).
- Never create a rip-current estimate. Link to the NWS Surf Zone Forecast.
- Meet WCAG 2.2 AA. Never block zoom. Never use colour as the only signal.
- Never skip or weaken a test to get green.
- Commit or push only when the lead asks.

## Commands (once the app is scaffolded)
`npm run dev` · `npm run build` · `npm run typecheck` · `npm run lint` · `npm test` · `npm run e2e -- --trace off`
