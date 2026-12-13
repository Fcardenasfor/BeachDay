# Agent and skill changelog

Owned by `agent-builder`. One entry per change: date, agent or skill, problem (with evidence), change, eval result. Newest first.

## 2026-12-13: supabase-auth-engineer and D6 auth skills (plan T1, `docs/plan/2026-12-13-supabase-auth.md`)
- **Problem:** D6 (new today) replaces the console password gate with Supabase Auth and a `super_admin` role. No agent owned identity, roles, RLS or the function guard, and six skills plus two agent bodies still taught the password gate. Evidence: `docs/decisions.md` D6; grep for `CONSOLE_PASSWORD_HASH`/`CSRF` in `.claude/`.
- **Change:**
  - New agent `supabase-auth-engineer` (opus, `disallowedTools: Agent`, 9 skills) and its knowledge folder (10 sourced notes, 3 run-tested examples).
  - New skills `supabase-auth`, `supabase-rls-roles`, `supabase-jwt-verification` (all `user-invocable: false`), wired per roster §3 (S24–S26).
  - D6 rewrites, old design kept only as "superseded by D6": `web-agent-security`, `netlify-functions`, `netlify-platform-config`, `vitest-unit-contract-testing`, `beach-day-context`, plus one-line D6 fixes in `playwright-axe-e2e` and `pwa-platform`. Agent bodies: `security-engineer`, `qa-engineer`, `agent-console-engineer` (no more `auth-login`/`auth-logout`), and one-line D6 fixes in `frontend-engineer`, `ux-designer-apple-hig`, `pwa-mobile-engineer`, `software-architect`.
  - `orchestrator`: `supabase-auth-engineer` added to `Agent(...)`; dispatch needs the Agent tool (main thread or nesting depth ≥ 2). Corrected `knowledge/orchestrator/docs/claude-code-subagents-delegation.md` and `team-orchestration`: with `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` a delegated orchestrator has no Agent tool; the old claim that it "may spawn any type" was wrong.
  - Checkers: `check-agents.ts` expects 14 agents and now fails when frontmatter skills and the roster skill matrix disagree or a skill is listed twice; `02-check-plan.ts` knows the new agent and only asserts the example plan's waves when run without a file.
  - `docs/agent-brains.md` (new), roster §1–§5, CLAUDE.md, `knowledge/README.md`.
- **Eval result:** static gates pass (see the T1 hand-off: `claude plugin validate` ×2, `check-agents.ts` 14 agents, plan checker on the D6 plan, `npm run verify`). Behavioural evals for the new agent are written in `evals/supabase-auth-engineer.md` but not yet run: agent-builder cannot spawn agents. No other agent's behaviour was re-evaluated; the edits to existing agents are D6 fact updates, not behaviour changes.
