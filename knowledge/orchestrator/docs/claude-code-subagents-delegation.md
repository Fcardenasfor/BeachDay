# Claude Code subagents: how delegation actually works

Source: https://code.claude.com/docs/en/sub-agents (retrieved 2026-12-13; full page cached, Claude Code 2.1.346 installed here).

## What a subagent sees (copied)
- "Each subagent starts with a fresh, isolated context window. It doesn't see your conversation history, the skills you've already invoked, or the files Claude has already read. Claude composes a delegation message that summarizes the task, and the subagent works from there."
- The initial context holds the agent's system prompt (the markdown body), its preloaded `skills:`, CLAUDE.md (unless `omitClaudeMd`), and the **task message**.
- "A subagent starts in the main conversation's current working directory. Within a subagent, `cd` commands don't persist between Bash ... tool calls".
→ **Every brief must stand alone**: goal, decision IDs, doc sections, exact paths, done-when check, hand-off format.

## Parallel and background (copied)
- "With nothing configured, a subagent other than `web-fetch` that Claude spawns from your main conversation starts in the background."
- "A background subagent's results reach Claude as a completion notification in a later turn. Claude waits for that notification before reporting the subagent's results, and if you ask about progress first, it reports that the subagent is still running."
- "By default, at least 20 subagents can run at once in a session. At the limit, spawning another with the Agent tool fails with `Concurrent subagent limit reached`" (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`).
- "Background subagents run with a smaller built-in tool set than foreground subagents". They keep Read, Grep, Glob, Bash, Edit, Write, WebFetch, WebSearch, Skill and others, and surface permission prompts in the main session.
- Page example prompt: "Research the authentication, database, and API modules in parallel using separate subagents".
→ Dispatch independent tasks as **several Agent calls in one message**. Never report a background task as done before its notification arrives.

## Nesting (copied)
- "By default, a subagent can spawn subagents of its own, up to three layers below the main conversation." `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` changes this; `1` turns nesting off.
- "To keep one subagent from spawning while nesting is on, such as a reviewer that should stay read-only, omit `Agent` from its `tools`".
→ Our experts set `disallowedTools: Agent`, so **all routing goes through the orchestrator**. That is by design (CLAUDE.md "How the team works").

## Restricting which agents the orchestrator can spawn (copied)
- "When an agent runs as the main thread with `claude --agent`, it can spawn subagents using the Agent tool. To restrict which subagent types it can spawn, use `Agent(agent_type)` syntax in the `tools` field", e.g. `tools: Agent(worker, researcher), Read, Bash`.
- "The `Agent(agent_type)` allowlist syntax applies only to an agent running as the main thread with `claude --agent`. In a subagent definition ... any type list inside the parentheses is ignored."
→ Our `orchestrator.md` lists the 12 experts in `Agent(...)`. That allowlist is enforced only for `claude --agent orchestrator`. If the orchestrator is itself delegated to as a subagent, it may spawn any type, so the brief rules above still matter.

## Delegation by description (copied)
- "Claude automatically delegates tasks based on the task description in your request, the `description` field in subagent configurations, and current context. To encourage proactive delegation, include phrases like "use proactively"".
- The combined descriptions trigger a warning above 15,000 tokens. Keep them short; put detail in the body.

## Model and effort (copied)
Model order: "1) per-invocation `model` parameter ... 2) the definition's `model` field, 3) `CLAUDE_CODE_SUBAGENT_MODEL`, 4) the main conversation's model". Effort: the definition's `effort`, overridden per invocation, and `CLAUDE_CODE_EFFORT_LEVEL` beats both.

## Failures (copied)
- Foreground: a subagent cut off by an API error returns partial output "with a note that the subagent was cut off".
- Background: "the subagent is marked failed, and when it ends, Claude receives a message that names the API error and includes the subagent's last output."
- `maxTurns`: "Claude Code returns its output marked as partial, and Claude can resume it".
→ Treat partial and failed hand-offs as **not done**. Resume or re-dispatch with a narrower brief.
