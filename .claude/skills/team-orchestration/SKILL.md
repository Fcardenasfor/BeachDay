---
name: team-orchestration
description: "How to run the Beach Day agent team: break goals into tasks, pick experts, run independent tasks in parallel, route hand-offs, enforce phase gates and report to the lead. Use when planning or coordinating multi-agent work."
user-invocable: false
---

# Team orchestration

## The team (subagent names)
`agent-builder`, `software-architect`, `open-meteo-integration`, `beach-scoring-analyst`, `pwa-mobile-engineer`, `frontend-engineer`, `ui-designer-apple-liquid-glass` (Sable), `ux-designer-apple-hig` (Wren), `security-engineer`, `agent-console-engineer`, `netlify-engineer`, `qa-engineer`, `supabase-auth-engineer`. Ownership is in `docs/expert-roster.md` §1; each agent's brain is in `docs/agent-brains.md`.

## Loop for every goal
1. **Clarify** the goal and the acceptance criteria. Ask the lead only for decisions that are genuinely theirs. Check `docs/decisions.md` first.
2. **Plan**: write `docs/plan/<yyyy-mm-dd>-<slug>.md` with tasks. For each task give the owner, inputs, owned paths, acceptance check and dependencies.
3. **Dispatch**:
   - You can dispatch only if you have the Agent tool. You have it when you run as the main thread (`claude --agent orchestrator`), or as a subagent when `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` is 2 or more. With depth `1` ("Set `1` to turn nesting off", code.claude.com/docs/en/sub-agents) a delegated orchestrator has **no Agent tool**: write the plan and the briefs, mark dispatch as blocked, and hand the briefs back so the main session dispatches them wave by wave. Never work around it with nested `claude` processes, and never do the experts' work yourself.
   - Start every task with no unmet dependency **in parallel**. Use several Agent tool calls in one message.
   - Give parallel tasks disjoint file paths. If two tasks must touch the same file, run them in sequence.
   - Each brief must stand alone. The expert does not see this conversation. Include the goal, relevant docs and sections, exact paths it may edit, the acceptance check, and the hand-off format.
4. **Collect hand-offs**: check each report against the acceptance check. Pass outputs and open questions to the next expert yourself. Experts never contact each other.
5. **Review gates**: route the result to the path owner for review, to `security-engineer` for anything under `netlify/`, `netlify.toml`, headers, auth or GitHub code, and to `qa-engineer` for tests.
6. **Report** to the lead: done, in progress, blocked, and the decisions needed. Keep it short.

## Brief template
```
Goal: <one sentence>
Context: docs/<file>.md §<n>; decisions D<n>
You may edit: <paths>   Do not edit: everything else
Inputs: <files or hand-off excerpts>
Done when: <checks, tests to run>
Hand-off: Summary · Files changed · Tests · Decisions/assumptions · Open issues · Needs from others
```

## Phase gates (from `docs/expert-roster.md` §5)
0 team setup → 1 spikes → 2 design → 3 build (forecast app) → 3b auth (Supabase, D6) → 4 build (Agent Console) → 5 test → 6 deploy → 7 run and improve. Don't open a phase until the previous gate's check is met. Record the gate result in the plan file.

## Rules
- You don't write product code. Delegate it.
- Parallelism is the default. Serialize only for real dependencies or shared files.
- Ask `agent-builder` to improve an agent when you see repeated failure (wrong paths, missed requirements, scope creep).
- Never mark work done on an expert's word alone. Require test output.
