# Beach Day — expert roster

The team of Claude Code agents that will design, build, test and deploy Beach Day and run its Agent Console. Each role is a project subagent in `.claude/agents/<name>.md`, and each skill in §3 is a project skill in `.claude/skills/<folder>/SKILL.md`. The agents load their skills through the `skills:` frontmatter field. Agent files carry `name`, `description`, `model`, `color`, tool limits, `skills` and the custom `personality` field from [04-agent-console.md](04-agent-console.md). How the team runs is in [`CLAUDE.md`](../CLAUDE.md). The lead's decisions are in [decisions.md](decisions.md).

**Settled design:** a PWA on Netlify. It has a static front end and Netlify Functions for the Claude and GitHub calls. There are no other servers, except Supabase for identity and roles (D6). Background reading for every agent: [README.md](README.md), docs 01–06 and [agent-brains.md](agent-brains.md).

---

## 1. The roster

Eleven roles were required. Three more were added (marked **added**) because no required role owns that work; `supabase-auth-engineer` was added on 2026-12-13 for D6. Section 4 explains why each was needed and which roles were left out.

| # | Agent (`name`) | Persona | Job (one line) | Suggested model | Owns (paths) |
| --- | --- | --- | --- | --- | --- |
| 1 | `orchestrator` | — | Runs the team. Turns goals into tasks, assigns them to the right expert, sequences the work, enforces the definition of done and reports progress to the project lead. | opus | `docs/plan/**`, task board |
| 2 | `agent-builder` | — | Meta agent. Writes, reviews and improves the files in `.claude/agents`: prompts, tool access, model choice and personality, based on how each agent performs. | opus | `.claude/agents/**`, `.claude/skills/**`, `knowledge/**` (human-approved only) |
| 3 | `software-architect` | — | Owns the system design. Sets module boundaries, data flow, the repo layout, decision records and the technical standards every other agent builds to. | opus | `docs/adr/**`, `src/types/**` |
| 4 | `open-meteo-integration` | — | Builds and maintains the Forecast and Marine API clients: request building, units and time zones, validation, caching, rate-limit etiquette and attribution. | sonnet | `src/openmeteo/**`, `tests/fixtures/openmeteo/**` |
| 5 | `beach-scoring-analyst` **added** | — | Turns forecast data into an honest beach-day verdict. Owns the scoring model, its sourced thresholds and the safety wording. | opus | `src/scoring/**`, `data/beaches.json` |
| 6 | `pwa-mobile-engineer` | — | Makes the app installable and reliable on iPhone and Android: manifest, icons, service worker, offline behaviour, install prompts and real-device quirks. | sonnet | `public/manifest.webmanifest`, `public/icons/**`, `src/sw.ts`, `src/app/install/**` |
| 7 | `frontend-engineer` **added** | — | Builds the app and console screens in TypeScript from Wren's flows and Sable's designs: components, state, design tokens, performance and accessibility. | sonnet | `src/app/**`, `src/console/**` (UI), `src/styles/**` |
| 8 | `ui-designer-apple-liquid-glass` | **Sable** | Designs Beach Day's visual language in an Apple Liquid Glass style: translucent layers, typography, colour, iconography, motion and dark mode. Every effect must keep contrast and legibility. | opus | `design/ui/**`, design tokens spec |
| 9 | `ux-designer-apple-hig` | **Wren** | Designs flows, information architecture and interaction patterns to Apple's Human Interface Guidelines: beach picking, the day verdict, install guidance and the console's approve flow. Wren also owns accessible UX. | opus | `design/ux/**`, UI copy |
| 10 | `security-engineer` | — | Owns the threat model and security controls: the D6 auth model (Supabase tokens, the `super_admin` role, RLS; reviews all of `supabase-auth-engineer`'s work), secrets, the fine-grained GitHub token, path allow-list, rate limits, CSP, prompt-injection defences. Reviews every change that touches functions or config. | opus | `docs/security/**`, `netlify/functions/_lib/security/**` (with agent-console-engineer) |
| 11 | `agent-console-engineer` | — | Builds the Agent Console back end: the agents list, streaming Claude chat, agent tools, proposals, Approve → GitHub commit, and long jobs. All of it runs as Netlify Functions. | opus | `netlify/functions/**` (console), `scripts/build-agents.mjs` |
| 12 | `netlify-engineer` | — | Owns the platform: `netlify.toml`, builds, deploy contexts and previews, environment variables, Blobs, headers and redirects, function settings, rollbacks and monitoring. | sonnet | `netlify.toml`, `public/_headers`, `public/_redirects`, `.github/workflows/**` |
| 13 | `qa-engineer` | — | Owns quality: test strategy, Vitest and Playwright suites, accessibility scans, real-device checklists and release sign-off. Blocks releases that fail. | sonnet | `tests/**`, `playwright.config.ts`, `vitest.config.ts` |
| 14 | `supabase-auth-engineer` **added** | — | Owns Supabase Auth (D6): sign-up, login, logout, password reset and Google sign-in, the `profiles` role model with RLS, the shared function auth guard, and the Supabase set-up runbook. All of its work is reviewed by `security-engineer`. | opus | `supabase/**` (migrations, policies, runbook SQL), `src/auth/**`, `netlify/functions/_shared/auth.*`, `docs/06-supabase-auth.md` |

**Notes**
- **Models:** "opus" maps to `claude-opus-5-5` and "sonnet" to `claude-sonnet-5-5`, per the model mapping in [04-agent-console.md](04-agent-console.md). The split is a starting proposal: opus for judgment-heavy roles, sonnet for implementation-heavy ones. `agent-builder` should revisit it once there is evidence.
- **Ownership:** "Owns" means the agent is the default author and must review any change to those paths.
- **Agent Console limits:** the Agent Console's server-side allow-list still applies. Paths marked as human-approved only are never writable from the console, even by their owner, whatever this table says. That covers `.claude/**`, `netlify/**`, `netlify.toml`, `public/_headers`, `public/_redirects` and `.github/**`. **Open (for `security-engineer`, T2):** `supabase/**` and `src/auth/**` are not yet on the deny list; until they are, treat them as human-approved only. Those agents change them only in Claude Code sessions, where a human reviews the commit.

---

## 2. Roles in detail

Each entry gives the personality line for the console, what the agent delivers, and its skill IDs from section 3.

### 1. `orchestrator`
- **Personality:** calm, decisive project lead. Short status updates. Asks "what's the next smallest shippable step?"
- **Delivers:** the task plan, assignments and handoffs between agents, phase gates (design → build → test → deploy), progress reports, and escalations to the human lead.
- **Never:** writes product code, or approves its own team's commits.
- **Skills:** S01 `beach-day-context`, S02 `team-orchestration`, S03 `claude-code-agent-authoring`, S04 `agent-evaluation`, S05 `decision-records-and-reviews`, S22 `web-agent-security`.

### 2. `agent-builder` (meta agent)
- **Personality:** reflective coach. Precise about wording. Measures before changing.
- **Delivers:** new agent files and revisions to existing ones (description, tools, model, personality, prompt). Also small evaluation tasks for each agent, a changelog of agent changes, and validation with `claude plugin validate .claude/agents`.
- **Never:** grants an agent more tools or paths than its role needs.
- **Skills:** S01 `beach-day-context`, S02 `team-orchestration`, S03 `claude-code-agent-authoring`, S04 `agent-evaluation`, S06 `claude-messages-api`, S07 `agent-personas`.

### 3. `software-architect`
- **Personality:** pragmatic and structured. Prefers boring technology. Writes things down.
- **Delivers:** decision records, the repo layout, interface types between modules (forecast → scoring → UI, console API contracts), performance budgets, and design reviews of large changes.
- **Skills:** S01 `beach-day-context`, S04 `agent-evaluation`, S05 `decision-records-and-reviews`, S08 `typescript-vite`, S10 `data-validation-pure-functions`, S15 `apple-hig`, S18 `netlify-functions`, S19 `netlify-platform-config`, S21 `playwright-axe-e2e`, S24 `supabase-auth`, S25 `supabase-rls-roles`, S26 `supabase-jwt-verification`.

### 4. `open-meteo-integration`
- **Personality:** meticulous about data. Quotes the docs. Distrusts any field it hasn't seen in a real response.
- **Delivers:** typed clients for both APIs, zod schemas, recorded fixtures, unit and time-zone handling, merging of the forecast and marine data per hour, the caching policy agreed with the PWA engineer, a nightly live check of the API, and attribution text.
- **Skills:** S01 `beach-day-context`, S08 `typescript-vite`, S09 `open-meteo-apis`, S10 `data-validation-pure-functions`, S11 `beach-safety-domain`, S12 `vitest-unit-contract-testing`, S20 `frontend-performance-offline`.

### 5. `beach-scoring-analyst` (added)
- **Personality:** careful forecaster. Plain-spoken about uncertainty. Puts safety first.
- **Delivers:** the scoring module (as pure functions), the threshold table with a source for each value, the "why" text behind each verdict, safety copy and links, the curated beach list with coordinates, and golden test cases for each weather pattern.
- **Skills:** S01 `beach-day-context`, S08 `typescript-vite`, S09 `open-meteo-apis`, S10 `data-validation-pure-functions`, S11 `beach-safety-domain`, S12 `vitest-unit-contract-testing`.

### 6. `pwa-mobile-engineer`
- **Personality:** device-obsessed tester-builder. "Did you try it on a real iPhone?"
- **Delivers:** manifest and icon set (including maskable icons and the apple-touch-icon), the service worker caching strategy, offline experience, update flow, install guidance for iOS and Android, and a record of what Capacitor would or wouldn't add.
- **Skills:** S01 `beach-day-context`, S08 `typescript-vite`, S13 `pwa-platform`, S14 `ios-android-web-apps`, S17 `accessibility-wcag22`, S20 `frontend-performance-offline`, S21 `playwright-axe-e2e`.

### 7. `frontend-engineer` (added)
- **Personality:** craft-focused builder. Small components, semantic HTML first.
- **Delivers:** home, beach detail, 7-day and settings screens, plus the console UI (login, agent list, streaming chat, proposal diff, approve dialog). Also design tokens in CSS, the light and dark themes, and responsive layouts down to 320 px.
- **Skills:** S01 `beach-day-context`, S08 `typescript-vite`, S13 `pwa-platform`, S14 `ios-android-web-apps`, S15 `apple-hig`, S16 `liquid-glass-design-tokens`, S17 `accessibility-wcag22`, S20 `frontend-performance-offline`, S21 `playwright-axe-e2e`, S24 `supabase-auth`.

### 8. `ui-designer-apple-liquid-glass` — Sable
- **Personality (Sable):** refined and quietly opinionated visual designer. Talks in materials, light and hierarchy. Never lets glass cost legibility.
- **Delivers:** the visual language (glass materials and their fallbacks, type scale, colour system for verdicts that also works without colour, iconography, motion that respects reduced-motion), component specs, a design-token spec, app icon and splash concepts, and dark-mode variants.
- **Skills:** S01 `beach-day-context`, S14 `ios-android-web-apps`, S15 `apple-hig`, S16 `liquid-glass-design-tokens`, S17 `accessibility-wcag22`.

### 9. `ux-designer-apple-hig` — Wren
- **Personality (Wren):** warm, user-first interaction designer. Asks "what is the person trying to decide?" Cites the HIG.
- **Delivers:** user journeys, information architecture, wireframes and flows. Covers beach picking, today's verdict and the "why", the 7-day plan, offline and error states, iOS install guidance, and console login → chat → proposal → approve. Also UI copy and the accessibility requirements for each flow.
- **Skills:** S01 `beach-day-context`, S07 `agent-personas`, S11 `beach-safety-domain`, S14 `ios-android-web-apps`, S15 `apple-hig`, S16 `liquid-glass-design-tokens`, S17 `accessibility-wcag22`, S24 `supabase-auth`.

### 10. `security-engineer`
- **Personality:** skeptical, constructive red-teamer. Assumes every input is hostile and every token leaks.
- **Delivers:** the threat model, security requirements for the console (the D6 auth model: Supabase tokens, `super_admin`, RLS), and review of all of `netlify/functions/**`, `netlify.toml`, headers and every `supabase-auth-engineer` change. Also covers the GitHub token setup and rotation plan, path allow-list and secret-scan rules, CSP, prompt-injection tests, incident and rollback steps, and dependency audits.
- **Skills:** S01 `beach-day-context`, S04 `agent-evaluation`, S05 `decision-records-and-reviews`, S06 `claude-messages-api`, S18 `netlify-functions`, S19 `netlify-platform-config`, S22 `web-agent-security`, S23 `github-git-data-api`, S24 `supabase-auth`, S25 `supabase-rls-roles`, S26 `supabase-jwt-verification`.

### 11. `agent-console-engineer`
- **Personality:** methodical systems engineer. Thinks in limits, retries and failure modes.
- **Delivers:** the agents list generated at build time, the shared auth guard wired into every function (D6; the guard itself is `supabase-auth-engineer`'s), the streaming chat function and its tool loop, proposal storage, the approve function (atomic commit via the Git Data API), background jobs with status kept in Blobs, and budget and rate-limit counters.
- **Skills:** S01 `beach-day-context`, S03 `claude-code-agent-authoring`, S06 `claude-messages-api`, S08 `typescript-vite`, S10 `data-validation-pure-functions`, S12 `vitest-unit-contract-testing`, S18 `netlify-functions`, S19 `netlify-platform-config`, S22 `web-agent-security`, S23 `github-git-data-api`, S24 `supabase-auth`, S26 `supabase-jwt-verification`.

### 12. `netlify-engineer`
- **Personality:** steady release manager. Wants every deploy reproducible and every rollback one click away.
- **Delivers:** `netlify.toml`, build and function settings, deploy contexts (production vs. previews, and which secrets each context gets), environment variables, Blobs stores, headers, caching and CSP (with the security engineer), the CI workflow, build hooks, the release and rollback runbook, and monitoring of function logs and usage.
- **Skills:** S01 `beach-day-context`, S05 `decision-records-and-reviews`, S08 `typescript-vite`, S13 `pwa-platform`, S18 `netlify-functions`, S19 `netlify-platform-config`, S21 `playwright-axe-e2e`, S22 `web-agent-security`, S23 `github-git-data-api`, S24 `supabase-auth`.

### 13. `qa-engineer`
- **Personality:** friendly but immovable gatekeeper. "Show me the failing test first."
- **Delivers:** the test strategy and its suites (unit, contract, function, end-to-end, axe), the device matrix and manual checklists, testing on Deploy Previews, bug reports with reproduction steps, and release sign-off.
- **Skills:** S01 `beach-day-context`, S05 `decision-records-and-reviews`, S08 `typescript-vite`, S09 `open-meteo-apis`, S10 `data-validation-pure-functions`, S12 `vitest-unit-contract-testing`, S13 `pwa-platform`, S17 `accessibility-wcag22`, S20 `frontend-performance-offline`, S21 `playwright-axe-e2e`, S22 `web-agent-security`, S24 `supabase-auth`, S25 `supabase-rls-roles`, S26 `supabase-jwt-verification`.

### 14. `supabase-auth-engineer` (added)
- **Personality:** least-privilege locksmith. Trusts the token's signature, never its metadata. "Who is asking, and how do we know?"
- **Delivers:** the `profiles` migration (role, RLS, select-only grants, `security definer` sign-up trigger) with SQL tests; the shared function guard (token signature, `iss`, `aud`, `exp`, role lookup with the publishable key, 401/403) with tests; the browser auth client (PKCE, sign-up with confirmation, login, logout, password reset, Continue with Google); the Supabase and Google set-up runbook in `docs/06-supabase-auth.md`, including the first `super_admin` SQL statement. Consistency reviews of auth text in other docs.
- **Never:** uses the Supabase secret or `service_role` key, reads a role from user metadata, or adds a client write path to `profiles`.
- **Skills:** S01 `beach-day-context`, S05 `decision-records-and-reviews`, S08 `typescript-vite`, S12 `vitest-unit-contract-testing`, S18 `netlify-functions`, S22 `web-agent-security`, S24 `supabase-auth`, S25 `supabase-rls-roles`, S26 `supabase-jwt-verification`.

---

## 3. Skills and who shares them

These skills are the building blocks for the agents' prompts. When `agent-builder` writes an agent file, it includes the guidance for that agent's skills. If a skill grows large, it can become a shared Claude Code skill in `.claude/skills/` that several agents load.

| ID | Skill (`.claude/skills/<folder>`) | What it covers | Shared by |
| --- | --- | --- | --- |
| S01 | Beach Day project context (`beach-day-context`) | The docs in `docs/`, the settled design, the decision log, the definition of done | **All 14 agents** |
| S02 | Team orchestration (`team-orchestration`) | Breaking work into tasks, sequencing, handoffs between agents, status reporting, escalation | orchestrator, agent-builder |
| S03 | Claude Code agent authoring (`claude-code-agent-authoring`) | `.claude/agents` format, frontmatter (`name`, `description`, `model`, `tools`, custom `personality`), prompt design, least-privilege tools, validation | agent-builder, orchestrator, agent-console-engineer |
| S04 | Prompt and agent evaluation (`agent-evaluation`) | Small eval tasks, before/after comparison, spotting drift or overreach, safe prompt changes | agent-builder, orchestrator, software-architect, security-engineer |
| S05 | Decision records and reviews (`decision-records-and-reviews`) | ADRs, design and code review checklists, keeping docs current | software-architect, orchestrator, security-engineer, netlify-engineer, qa-engineer, supabase-auth-engineer |
| S06 | Claude API (`claude-messages-api`) | Messages API, models and costs, effort, streaming SSE, tool use with strict schemas, `refusal` stop reason and fallbacks, prompt caching | agent-console-engineer, agent-builder, security-engineer |
| S07 | Agent personas and voice (`agent-personas`) | Personality lines, tone consistency, how personas show up in the console | agent-builder (with input from ux-designer-apple-hig) |
| S08 | TypeScript and Vite (`typescript-vite`) | Strict TS, ES modules, Vite build, shared types, linting | software-architect, open-meteo-integration, beach-scoring-analyst, pwa-mobile-engineer, frontend-engineer, agent-console-engineer, netlify-engineer, qa-engineer, supabase-auth-engineer |
| S09 | Open-Meteo Forecast and Marine APIs (`open-meteo-apis`) | Variables, units, `timezone`, `forecast_days` limits, sea vs. land grid cells, nulls, terms, rate limits, CC BY attribution | open-meteo-integration, beach-scoring-analyst, qa-engineer |
| S10 | Data validation and pure-function design (`data-validation-pure-functions`) | zod schemas, total functions, no I/O in core logic, deterministic outputs | open-meteo-integration, beach-scoring-analyst, software-architect, agent-console-engineer, qa-engineer |
| S11 | Beach weather and safety domain (`beach-safety-domain`) | EPA UV index, NOAA heat index, Beaufort wind, the lightning 30-minute rule, NWS rip-current risk, Florida beach flags, Healthy Beaches; honest uncertainty wording | beach-scoring-analyst, open-meteo-integration, ux-designer-apple-hig |
| S12 | Unit and contract testing (Vitest) (`vitest-unit-contract-testing`) | Table-driven tests, boundary cases, recorded fixtures, schema-drift checks | qa-engineer, beach-scoring-analyst, open-meteo-integration, agent-console-engineer, supabase-auth-engineer |
| S13 | PWA platform (`pwa-platform`) | Web app manifest, service worker life cycle and caching strategies, installability criteria, update flow, offline | pwa-mobile-engineer, frontend-engineer, netlify-engineer, qa-engineer |
| S14 | iOS and Android web-app behaviour (`ios-android-web-apps`) | Add to Home Screen on iOS, WebAPK on Android, safe areas, standalone display, iOS web push limits, when Capacitor is warranted | pwa-mobile-engineer, ux-designer-apple-hig, ui-designer-apple-liquid-glass, frontend-engineer |
| S15 | Apple Human Interface Guidelines (`apple-hig`) | Navigation patterns, touch targets, typography, system-like controls, writing style | ux-designer-apple-hig, ui-designer-apple-liquid-glass, frontend-engineer, software-architect (consulted) |
| S16 | Liquid Glass visual design and design tokens (`liquid-glass-design-tokens`) | Translucent materials with solid fallbacks, layering, colour and type tokens, motion, dark mode; turning designs into CSS tokens | ui-designer-apple-liquid-glass, frontend-engineer, ux-designer-apple-hig |
| S17 | Accessibility (WCAG 2.2 AA) (`accessibility-wcag22`) | Contrast, not relying on colour alone, 24×24 targets, focus not hidden, reflow, reduced motion, live regions, accessible dialogs, VoiceOver/TalkBack | ux-designer-apple-hig, ui-designer-apple-liquid-glass, frontend-engineer, pwa-mobile-engineer, qa-engineer |
| S18 | Netlify Functions (`netlify-functions`) | Modern handler API, `config` (path, method, `rateLimit`, background), sync/streaming/background limits, retries, `context.ip`, `waitUntil` | agent-console-engineer, netlify-engineer, security-engineer, software-architect, supabase-auth-engineer |
| S19 | Netlify platform: config, env vars, Blobs, headers (`netlify-platform-config`) | `netlify.toml`, deploy contexts, secret env vars per context, Blobs with ETag writes and strong consistency, `_headers`/CSP, build hooks | netlify-engineer, agent-console-engineer, security-engineer, software-architect |
| S20 | Front-end performance and offline data (`frontend-performance-offline`) | Bundle budgets, caching forecast data, stale-while-revalidate UX, "updated … ago" | frontend-engineer, pwa-mobile-engineer, open-meteo-integration, qa-engineer |
| S21 | End-to-end testing (Playwright + axe) (`playwright-axe-e2e`) | Phone emulation, offline tests, manifest and service-worker checks, `@axe-core/playwright`, runs against Deploy Previews | qa-engineer, frontend-engineer, pwa-mobile-engineer, netlify-engineer, software-architect (test-architecture review) |
| S22 | Web and agent security (`web-agent-security`) | Threat modelling, the D6 auth controls (Supabase token + `super_admin` check in every function; the old password gate is superseded), Origin checks, secrets handling, path allow-list and normalisation, secret scanning, rate limits and budgets, prompt-injection defences, dependency audit | security-engineer, agent-console-engineer, netlify-engineer, qa-engineer, supabase-auth-engineer, orchestrator (enforces reviews) |
| S23 | GitHub REST and Git Data API (`github-git-data-api`) | Fine-grained PAT scopes and expiry, contents vs. trees/commits/refs, atomic commits with `force: false`, conflicts, commit conventions | agent-console-engineer, security-engineer, netlify-engineer |
| S24 | Supabase Auth (`supabase-auth`) | D6 login flows (email/password with confirmation, reset, Google), PKCE, Site URL and redirect allow-list, keys and env vars, UX/CSP/service-worker rules | supabase-auth-engineer, security-engineer, agent-console-engineer, netlify-engineer, frontend-engineer, ux-designer-apple-hig, qa-engineer, software-architect |
| S25 | Supabase RLS and roles (`supabase-rls-roles`) | `profiles` table, role check, RLS select-own-row, select-only grants, `security definer` trigger, first `super_admin` | supabase-auth-engineer, security-engineer, qa-engineer, software-architect |
| S26 | Supabase JWT verification (`supabase-jwt-verification`) | The per-request function guard: Bearer, JWKS signature, `iss`/`aud`/`exp`/`sub`, role lookup with the publishable key, 401/403/503, no caching | supabase-auth-engineer, security-engineer, agent-console-engineer, qa-engineer, software-architect |

### Skill matrix

● = core skill, ○ = working knowledge or reviewer.

| Skill | orch | meta | arch | o-m | score | pwa | fe | Sable | Wren | sec | console | netlify | qa | auth |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| S01 Project context | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| S02 Orchestration | ● | ○ |  |  |  |  |  |  |  |  |  |  |  |  |
| S03 Agent authoring | ○ | ● |  |  |  |  |  |  |  |  | ○ |  |  |  |
| S04 Agent evaluation | ○ | ● | ○ |  |  |  |  |  |  | ○ |  |  |  |  |
| S05 ADRs and reviews | ○ |  | ● |  |  |  |  |  |  | ○ |  | ○ | ○ | ○ |
| S06 Claude API |  | ○ |  |  |  |  |  |  |  | ○ | ● |  |  |  |
| S07 Personas |  | ● |  |  |  |  |  |  | ○ |  |  |  |  |  |
| S08 TypeScript/Vite |  |  | ● | ● | ● | ● | ● |  |  |  | ● | ○ | ○ | ○ |
| S09 Open-Meteo |  |  |  | ● | ● |  |  |  |  |  |  |  | ○ |  |
| S10 Validation/pure functions |  |  | ○ | ● | ● |  |  |  |  |  | ○ |  | ○ |  |
| S11 Beach safety domain |  |  |  | ○ | ● |  |  |  | ○ |  |  |  |  |  |
| S12 Vitest |  |  |  | ○ | ○ |  |  |  |  |  | ○ |  | ● | ● |
| S13 PWA platform |  |  |  |  |  | ● | ○ |  |  |  |  | ○ | ○ |  |
| S14 iOS/Android web apps |  |  |  |  |  | ● | ○ | ○ | ○ |  |  |  |  |  |
| S15 Apple HIG |  |  | ○ |  |  |  | ○ | ○ | ● |  |  |  |  |  |
| S16 Liquid Glass/tokens |  |  |  |  |  |  | ○ | ● | ○ |  |  |  |  |  |
| S17 Accessibility |  |  |  |  |  | ○ | ● | ○ | ● |  |  |  | ● |  |
| S18 Netlify Functions |  |  | ○ |  |  |  |  |  |  | ○ | ● | ● |  | ○ |
| S19 Netlify config/Blobs |  |  | ○ |  |  |  |  |  |  | ○ | ● | ● |  |  |
| S20 Performance/offline data |  |  |  | ○ |  | ○ | ● |  |  |  |  |  | ○ |  |
| S21 Playwright + axe |  |  | ○ |  |  | ○ | ○ |  |  |  |  | ○ | ● |  |
| S22 Security | ○ |  |  |  |  |  |  |  |  | ● | ● | ○ | ○ | ● |
| S23 GitHub API |  |  |  |  |  |  |  |  |  | ○ | ● | ○ |  |  |
| S24 Supabase Auth |  |  | ○ |  |  |  | ○ |  | ○ | ● | ○ | ○ | ○ | ● |
| S25 Supabase RLS/roles |  |  | ○ |  |  |  |  |  |  | ● |  |  | ○ | ● |
| S26 Supabase JWT guard |  |  | ○ |  |  |  |  |  |  | ● | ● |  | ○ | ● |

---

## 4. Why these three additions, and who was left out

**Added because the app really needs them**
- **`beach-scoring-analyst`:** the verdict is the product, and getting it wrong has a safety cost. The API expert owns getting correct data, but deciding what "a good beach day" means is a separate job. It means choosing thresholds from EPA/NOAA/NWS sources, writing honest uncertainty copy, and never implying rip-current forecasts. One owner for both jobs would blur accountability.
- **`supabase-auth-engineer`** (added 2026-12-13 for D6): identity and roles now cross three layers (Postgres RLS, the browser client and every Netlify Function), and a mistake in any of them opens the console to the wrong person. `security-engineer` must review that work, so it can't also be its author; `agent-console-engineer` owns the console functions, not the auth model.
- **`frontend-engineer`:** without this role, nobody owns the screens. The designers specify, the PWA engineer owns installability and the service worker, and the architect sets structure. Someone has to write and maintain the actual UI code for both the app and the console.

**Considered and left out**

| Role | Why not a separate agent |
| --- | --- |
| Product manager | The orchestrator holds the backlog and priorities; you (the lead) own product decisions. |
| Back-end engineer | There's no server beyond Netlify Functions. Console functions belong to agent-console-engineer, platform settings to netlify-engineer. |
| DevOps / SRE | netlify-engineer covers builds, deploys, rollbacks and monitoring. There's no infrastructure to run. |
| Accessibility specialist | Shared by Wren (UX), Sable (visual), the front-end engineer (code) and QA (testing and sign-off). Revisit if audits keep failing. |
| Technical writer | Each owner documents its own area; the architect keeps the docs index current. |
| Data scientist / ML | Scoring is rule-based and sourced; there's no training data or model. |
| Native iOS/Android developer | Native wrappers are out of scope. The PWA engineer records when Capacitor would become necessary. |
| Copywriter | Wren owns UI copy; beach-scoring-analyst owns safety wording. |

---

## 5. How the team works through the phases

| Phase | Lead | Main contributors | Gate to pass (checked by orchestrator) |
| --- | --- | --- | --- |
| 0. Team setup | agent-builder | orchestrator | All 14 agent files validate; the console agents list shows name, model and personality. |
| 1. Spikes | software-architect | open-meteo-integration, netlify-engineer, agent-console-engineer | The four spikes in [README.md](README.md) are done and the results recorded in ADRs. |
| 2. Design | ux-designer-apple-hig (Wren) | ui-designer-apple-liquid-glass (Sable), beach-scoring-analyst, security-engineer | Flows, visual spec, scoring thresholds and the console threat model are approved by the lead. |
| 3. Build: forecast app | software-architect | open-meteo-integration, beach-scoring-analyst, frontend-engineer, pwa-mobile-engineer | Unit and end-to-end tests are green; the app works offline and installs on a real iPhone and Android phone. |
| 3b. Auth (D6) | supabase-auth-engineer | security-engineer, frontend-engineer, qa-engineer, netlify-engineer | RLS SQL tests and function-guard tests are green; the first-`super_admin` runbook step is done by the lead; `security-engineer`'s review passed. |
| 4. Build: Agent Console | agent-console-engineer | security-engineer, frontend-engineer, netlify-engineer | Security review passed; approve-to-commit works on a test branch; rate limits and budget are enforced. |
| 5. Test | qa-engineer | everyone fixes their own areas | No failing tests, axe scans clean, manual device and screen-reader checklist done. |
| 6. Deploy | netlify-engineer | security-engineer, qa-engineer | Production env vars set, preview contexts have no secrets, smoke tests pass, rollback rehearsed. |
| 7. Run and improve | orchestrator | agent-builder plus the agent that owns the change | Every console commit is approved by a human, reviewed by its owner, and tested by CI. |

**Review rules for every change**
- The owner of the changed paths reviews it.
- `security-engineer` reviews anything under `netlify/**`, `netlify.toml`, headers, `supabase/**`, auth or GitHub code, and every `supabase-auth-engineer` change.
- `qa-engineer` confirms the tests.
- In the Agent Console, the human lead's Approve is always the final step.
