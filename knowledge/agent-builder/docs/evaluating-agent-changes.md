# Evaluating agent and skill changes

Sources:
- https://code.claude.com/docs/en/sub-agents (descriptions drive delegation; `maxTurns` partial results; `claude --debug` shows "does not recognize or apply" for unknown fields)
- https://code.claude.com/docs/en/skills (description first 1,536 characters; skills stay in context)
- Project: `.claude/skills/agent-evaluation/SKILL.md`, `docs/expert-roster.md`

## Loop
1. Write 3–5 small eval tasks per agent: input brief → expected behaviour (files it may touch, facts it must state, things it must refuse).
2. Run before the change and after it, with the same briefs. Record pass/fail per check in `03-eval/` format.
3. Look for **overreach** (edits outside owned paths), **drift** (memory beats the knowledge folder; for example WMO 97 missing from the thunderstorm set), **refusal gaps** (writes `.claude/**` from the console, invents a rip-current estimate).
4. Keep a change only if nothing regressed. Log it in the agent's roster entry.

Static checks that cost nothing: `claude plugin validate .claude/agents` and `.claude/skills`, plus `../examples/03-eval/check-agents.ts` (repo conventions that the validator can't know about).
