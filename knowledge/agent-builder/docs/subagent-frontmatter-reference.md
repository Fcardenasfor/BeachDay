# Subagent file reference (`.claude/agents/*.md`)

Source: https://code.claude.com/docs/en/sub-agents (retrieved 2026-12-13; Claude Code 2.1.346 installed here).

## Format (copied)
- "Subagent files use YAML frontmatter for configuration, followed by the system prompt in Markdown." Subagents get that prompt "plus basic environment details like the working directory, not the Claude Code system prompt."
- Only `name` and `description` are required. "Multi-word field names use camelCase, such as `maxTurns` and `disallowedTools`, and must match the table exactly: Claude Code ignores a field it doesn't recognize without reporting an error." → **Typos fail silently**, so validate.
- `name`: at most 256 characters, no `:`. Files are skipped if `name` starts with `-`. A file with a `name` but no `description` is skipped.
- Files are picked up "within a few seconds" with no restart. Directories are scanned recursively; identity comes only from `name`.

## Fields we use
| Field | Rule (from the table) | Beach Day convention |
| --- | --- | --- |
| `tools` | Comma string or YAML list; "Inherits every tool available to subagents if omitted" | Least privilege. Designers have no Bash |
| `disallowedTools` | "removed from inherited or specified list"; `Bash(git push *)` "still removes the whole tool" | `Agent` on every expert, so routing goes through the orchestrator |
| `model` | `sonnet`, `opus`, `haiku`, `fable`, a full ID, or `inherit` | `opus` for orchestrator, architect, security; others per roster |
| `skills` | "The full skill content is injected, not only the description"; first 32 distinct names; `disable-model-invocation: true` skills can't be preloaded | Each agent lists its roster skills |
| `color` | red, blue, green, yellow, purple, orange, pink, cyan | |
| `effort`, `maxTurns`, `isolation: worktree`, `memory`, `background`, `omitClaudeMd`, `initialPrompt` | see the page | Not used yet. Add only with a reason in the roster |

Unknown keys (like our `personality:`) are ignored by Claude Code. We keep `personality` deliberately for the Agent Console, which reads it. That's documented in docs/04 and the agent-personas skill.

## Spawning rules (copied)
- "`Agent(agent_type)` allowlist syntax applies only to an agent running as the main thread with `claude --agent`."
- "To keep one subagent from spawning while nesting is on ... omit `Agent` from its `tools`".
- Depth (re-checked 2026-12-13): "By default, a subagent can spawn subagents of its own, up to three layers below the main conversation. At the depth limit, Claude Code withholds the `Agent` tool from every subagent". `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`: "Set `1` to turn nesting off." So a delegated `orchestrator` can dispatch only with depth ≥ 2; as the main thread it always can.
- Description budget: a warning appears when the combined descriptions exceed 15,000 tokens. "Trim the `description` fields ... and move detail into each subagent's system prompt".

## Validate
`claude plugin validate .claude/agents` (validates "the skills, agents, and commands in a directory"; exit code 0 = valid). See `../examples/01-good-agent/` for a passing file.
