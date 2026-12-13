---
name: claude-code-agent-authoring
description: "How to write and change Claude Code project subagents (.claude/agents/*.md) and project skills (.claude/skills/*/SKILL.md) for Beach Day: frontmatter fields, least-privilege tools, skills wiring, descriptions and validation. Use when creating, editing or reviewing agent or skill files."
user-invocable: false
---

# Claude Code agent and skill authoring

Source: code.claude.com/docs/en/sub-agents and /skills (read 2026-12-13).

## Subagent files: `.claude/agents/<name>.md`
- YAML frontmatter must start on line 1, followed by the Markdown body, which is the subagent's system prompt. Subagents get this prompt and environment details, not the full Claude Code system prompt. Project `CLAUDE.md` is loaded unless `omitClaudeMd: true`.
- Required: `name` (≤ 256 chars, no `:`, must not start with `-`) and `description` (when Claude should delegate).
- Optional fields used here:
  - `model`: `opus`, `sonnet`, `haiku`, `fable`, a full ID, or `inherit`.
  - `tools`: a comma string or a YAML list. Omitted means all tools are inherited.
  - `disallowedTools`: removes tools from the set.
  - `skills`: a YAML list. The full content of each skill is preloaded, up to 32 skills.
  - `color`: `red`, `blue`, `green`, `yellow`, `purple`, `orange`, `pink` or `cyan`.
  - Others: `effort`, `maxTurns`, `memory`, `isolation: worktree`, `permissionMode`, `hooks`, `mcpServers`.
- Field names are camelCase and must match exactly. **Unknown keys are ignored silently**, so our custom `personality:` key is safe and is read by `scripts/build-agents.mjs` for the console.
- A file is skipped if the YAML doesn't parse, `name` is missing or invalid, or `description` is missing.
- `Agent(a, b)` in `tools` limits which subagents can be spawned, but only when the agent runs as the main thread (`claude --agent <name>`). Inside a subagent the list in parentheses is ignored.
- Subagents can spawn subagents up to 3 levels deep by default; `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` turns nesting off, and then a delegated orchestrator has no Agent tool at all. On this team, only `orchestrator` may spawn agents. Every expert has `disallowedTools: Agent`.

## Skill files: `.claude/skills/<name>/SKILL.md`
- Frontmatter fields:
  - `name`: defaults to the directory name.
  - `description`: put the key use case first. The listing truncates `description` plus `when_to_use` at 1,536 chars.
  - `user-invocable: false`: for background knowledge.
  - `disable-model-invocation: true`: for side-effect workflows. **Such skills can't be preloaded** through a subagent's `skills` list, so never set it on a team skill.
  - Others: `allowed-tools`, `context: fork` with `agent`, `paths`, `model`, `effort`.
- Keep a SKILL.md under 500 lines. Move reference material to sibling files and link them. Preloaded skill content stays in context, so be concise.
- Don't name a project skill after a bundled one (for example `claude-api`). Use a distinct name.

## Beach Day conventions
- One agent per role in `docs/expert-roster.md`. Frontmatter order: `name`, `description`, `personality`, `model`, `color`, `tools`/`disallowedTools`, `skills`.
- `description` gives the role and when to delegate, in 1–2 sentences. Name the paths it owns.
- The body has these sections: Role, Before you answer, Owns, Responsibilities, How you work, Hand-off, Never.
- **Before you answer** tells the agent to read every file in `knowledge/<name>/` (docs and examples) first and to prefer it over memory. Every agent needs a `knowledge/<name>/` folder with sourced `docs/` and 2–3 passing `examples/` (see `knowledge/README.md`).
- Least privilege: designers get no Bash. Experts get no Agent tool. Only the orchestrator can spawn agents.
- Skills wiring must match the "Shared by" column in `docs/expert-roster.md` §3. Update both together.
- **The Agent Console can never write `.claude/**`.** Agent and skill changes happen only in Claude Code sessions with human review.

## Validate
- Parse every frontmatter as YAML, and check names, skills references and duplicates.
- Run `claude plugin validate .claude/agents` and `.claude/skills`. It only **warns** on a missing `description` and passes a `name` with `:` or unparseable YAML in `tools`, so also run `node --experimental-strip-types knowledge/agent-builder/examples/03-eval/check-agents.ts`, which fails on those.
- Run `claude --debug` and search for `does not recognize or apply` to catch mistyped fields.
