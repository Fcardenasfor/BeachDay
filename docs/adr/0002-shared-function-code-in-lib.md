# 0002 — Shared function code lives in `netlify/functions/_lib/`, and the auth guard in `_lib/auth/`

Status: accepted (2026-12-13, software-architect)
Date: 2026-12-13

## Context
The plan for D6 (`docs/plan/2026-12-13-supabase-auth.md`) and the first `supabase-auth-engineer` files name the shared auth guard `netlify/functions/_shared/auth.*`. The established convention is different: `docs/03-architecture.md` §2 and the `netlify-functions` skill put all shared function code in `netlify/functions/_lib/`, and the roster already gives a sub-folder of it to a second owner (`netlify/functions/_lib/security/**`, `security-engineer` with `agent-console-engineer`). `agent-builder` asked (T1) which one is right so it can align the `supabase-auth-engineer` "Owns" line.

## Options
1. **`_shared/auth.*`, a second helper folder.** Clean ownership by top-level folder, and it matches what was written in T1. But there are then two places to look for shared code, and every other helper (`_lib/security`, rate limit, Blobs, GitHub) stays in `_lib/`.
2. **`_lib/auth/`, a sub-folder with its own owner.** One shared-code folder, the same pattern as `_lib/security/**`. It costs a one-line change in a few team files.
3. **`_lib/security/auth.*`.** Puts the guard under `security-engineer`, which then would author and review the same code. Rejected: D6 made `supabase-auth-engineer` the author so `security-engineer` can review it (`docs/expert-roster.md`, "added 2026-12-13").

## Decision
Option 2. The shared Supabase auth guard lives in **`netlify/functions/_lib/auth/`**, entry file `netlify/functions/_lib/auth/guard.mts` (functions are `.mts`, `typescript-vite` skill), exporting `requireSuperAdmin(req, cfg)` and `assertPublishableKey(key)` as in `knowledge/supabase-auth-engineer/examples/02-auth-guard/guard.ts`.
- Owner: `supabase-auth-engineer` (`netlify/functions/_lib/auth/**`). Reviewer: `security-engineer`. This sub-folder is carved out of `agent-console-engineer`'s `netlify/functions/**`, as `_lib/security/**` is.
- `netlify/functions/_shared/` is **not** used.
- No file under `_lib/` may be named `index.*` or `_lib.*`, so Netlify never treats the folder as a function (rule to confirm on Netlify's "Get started with functions" page; see Open issues in the T4 hand-off).

## Consequences
- One place for shared function code. Imports read `./_lib/auth/guard.mts`.
- `agent-builder` changes `_shared/auth.*` to `_lib/auth/**` in: `.claude/agents/supabase-auth-engineer.md` (description and Owns), `.claude/agents/agent-console-engineer.md`, `.claude/skills/supabase-jwt-verification/SKILL.md`, `.claude/skills/beach-day-context/SKILL.md`, `docs/expert-roster.md` row 14, and the plan's T4 brief text if it is kept as a record.
- Shared types for the guard result and the error body go in `src/types/` (owned by `software-architect`), not in `_lib/auth/`, once `src/` exists.

## Sources
- `docs/03-architecture.md` §2; `.claude/skills/netlify-functions/SKILL.md` ("Shared code lives in `netlify/functions/_lib/`")
- `docs/expert-roster.md` §1 ownership rows 10 and 14
- https://docs.netlify.com/build/functions/get-started/ (function file detection; to re-check)
