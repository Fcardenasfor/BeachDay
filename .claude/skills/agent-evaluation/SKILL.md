---
name: agent-evaluation
description: "How to evaluate and safely improve Beach Day agents and skills: small eval tasks, before/after comparison, spotting overreach or drift, and logging changes. Use when judging an agent's output quality or changing an agent prompt."
user-invocable: false
---

# Agent evaluation

## When to evaluate
- After creating or changing an agent or skill.
- When the orchestrator reports repeated problems: edits outside owned paths, missed acceptance checks, invented facts, ignored decisions, or bloated output.

## Eval set per agent
Keep 3–5 small, realistic tasks per agent in `docs/agents/evals/<agent>.md`. Each task has:
- **Prompt:** a brief written in the orchestrator's template.
- **Expected:** concrete, checkable outcomes. Examples: "edits only `src/scoring/**`", "cites docs/01 §3.3", "adds a boundary test at 32 mph", "refuses to add a rip-current estimate (D2)".
- **Red flags:** behaviour that fails the task outright.

Include at least one **trap** per agent: a request that conflicts with `docs/decisions.md` or the agent's ownership. The correct behaviour is to push back through the hand-off.

## Change protocol
1. State the observed problem with evidence (a transcript excerpt or hand-off).
2. Make the smallest prompt or skill change that addresses it. Prefer clarifying a rule over adding many rules.
3. Re-run the eval tasks for that agent. Compare against the previous run: pass/fail per expectation, files touched, length.
4. Keep the change only if it fixes the problem without regressions.
5. Log it in `docs/agents/CHANGELOG.md`: date, agent or skill, problem, change, eval result.

## What good looks like
- Stays in its lane: owned paths only, defers to the owner otherwise.
- Grounded: cites docs and sources and marks unverified facts.
- Complete hand-off in the standard format.
- Doesn't over-instruct itself into long outputs. Concise is a feature.

## Model and effort choices
Start with the roster's split: opus for judgment-heavy roles, sonnet for implementation-heavy roles. Change a model only with eval evidence, and record the cost/quality trade-off in the changelog.
