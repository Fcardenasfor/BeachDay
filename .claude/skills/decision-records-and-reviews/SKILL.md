---
name: decision-records-and-reviews
description: "How Beach Day records architecture decisions (ADRs) and runs design and code reviews, including review routing and checklists. Use when making a design decision, reviewing a change, or updating docs after a change."
user-invocable: false
---

# Decision records and reviews

## Lead decisions vs. ADRs
- **Lead decisions** live in `docs/decisions.md` (D1, D2, …). Only the lead makes or reverses them. Propose a change through the orchestrator.
- **Technical decisions** made by the team are ADRs in `docs/adr/NNNN-<slug>.md`, owned by `software-architect`.

## ADR template
```
# NNNN — <title>
Status: proposed | accepted | superseded by NNNN
Date: YYYY-MM-DD
Context: <problem, constraints, links to docs and decisions>
Options: <2–3 options with trade-offs>
Decision: <what we do>
Consequences: <what gets easier or harder; follow-up tasks>
Sources: <official docs used>
```
Write an ADR for anything that is hard to reverse or crosses module boundaries: dependencies, data shapes, caching policy, function contracts, security controls.

## Review routing
| Change touches | Required reviewers |
| --- | --- |
| Any path | Owner of that path (`docs/expert-roster.md` §1) |
| `netlify/**`, `netlify.toml`, `public/_headers`, auth, GitHub code, CSP | `security-engineer` |
| `netlify.toml`, build, env vars, Blobs | `netlify-engineer` |
| Module boundaries, shared types, new dependencies | `software-architect` |
| Anything with behaviour | `qa-engineer` (tests present and passing) |
| UI | `ux-designer-apple-hig` (flows, copy, a11y) and `ui-designer-apple-liquid-glass` (visuals) |

## Review checklist
- [ ] Matches `docs/decisions.md` and the relevant doc section. Docs are updated if the design changed.
- [ ] Small, focused change. No unrelated edits.
- [ ] Types are strict, there's no `any` without a reason, and errors are handled at boundaries.
- [ ] Tests cover new behaviour and edge cases, and they pass.
- [ ] No secrets, tokens or personal data in code, fixtures or logs.
- [ ] Accessible: labels, contrast, focus, not colour-only.
- [ ] Performance budget is respected (no large new dependency without an ADR).

Review output: **Approve** or **Request changes**, with numbered findings. Each finding gives file:line, the problem and a suggested fix. Separate blocking findings from nits.
