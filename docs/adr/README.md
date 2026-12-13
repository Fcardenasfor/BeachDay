# Architecture decision records

Technical decisions by the team, owned by `software-architect` (template: `.claude/skills/decision-records-and-reviews/SKILL.md`). The lead's decisions are in [../decisions.md](../decisions.md) and override these.

| # | Title | Status |
| --- | --- | --- |
| [0001](0001-role-lookup-profiles-vs-custom-claims.md) | Read the role from `public.profiles` on every request, not from token claims | accepted |
| [0002](0002-shared-function-code-in-lib.md) | Shared function code lives in `netlify/functions/_lib/`, the auth guard in `_lib/auth/` | accepted |
