# Phase gates and review routing (project sources)

Sources (project docs, the source of truth for process):
- `docs/expert-roster.md` §1 ownership, §5 phase gates: https://github.com/fcardenasfor/beachday/blob/main/docs/expert-roster.md
- `docs/decisions.md` D1–D5: https://github.com/fcardenasfor/beachday/blob/main/docs/decisions.md
- `CLAUDE.md` "How the team works": https://github.com/fcardenasfor/beachday/blob/main/CLAUDE.md
- Why experts can't route to each other (`disallowedTools: Agent`): https://code.claude.com/docs/en/sub-agents

| Changed path | Reviewers (in addition to the author) |
| --- | --- |
| anything | owner of each path (roster §1) |
| `netlify/**`, `netlify.toml`, `public/_headers`, auth, GitHub code | `security-engineer` |
| `tests/**`, any change with tests | `qa-engineer` confirms the test run |
| `.claude/**` | `agent-builder` only, in a Claude Code session with human review. The Agent Console must never write it |

Gates: 0 team setup → 1 spikes → 2 design → 3 forecast app → 4 Agent Console → 5 test → 6 deploy → 7 run and improve. Record each gate's evidence (test output, reviewer sign-off) in the plan file before opening the next phase.

**Not done** means any of these: no test output, a partial or failed subagent result, a reviewer is missing, or a decision conflict was raised but not answered by the lead.
