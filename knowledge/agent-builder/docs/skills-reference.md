# Skill file reference (`.claude/skills/<name>/SKILL.md`)

Source: https://code.claude.com/docs/en/skills (retrieved 2026-12-13).

## Location and layout
- Project skills: `.claude/skills/<skill-name>/SKILL.md`. "Commit it so your team gets it too."
- Supporting files (`reference.md`, `examples.md`, `scripts/`) load only when needed; "scripts are executed, not loaded".
- "Keep `SKILL.md` under 500 lines. Move detailed reference material to separate files." "Once a skill loads, its content stays in context across turns."

## Frontmatter (copied rules)
- "Field names use lowercase words separated by hyphens, except `when_to_use`." Unknown fields are ignored silently. If the YAML doesn't parse, "the skill loads with no fields set".
- `name`: "Defaults to the directory name." `description`: "What the skill does and when to use it ... Put the key use case first". Combined with `when_to_use` it is truncated at **1,536 characters** in the listing.
- `user-invocable: false`: hides the skill from the `/` menu (use it for background knowledge). It can still be preloaded.
- `disable-model-invocation: true`: Claude won't load it automatically, **and it can't be preloaded into subagents**. Use it only for side-effect commands like `/deploy`.
- `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context: fork` + `agent`, `paths`, `hooks`, `metadata`: see the page.
- Refused name characters include control and zero-width characters, `<` and `>`, and double spaces. Angle brackets in `description` show escaped, so use `[arg]` instead.
- Outside Claude Code (claude.ai upload, Skills API), only `name, description, license, compatibility, metadata, allowed-tools` are allowed. Other keys are a hard error there.

## Substitutions
`$ARGUMENTS`, `$0`/`$1`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_SESSION_ID}`.

## Beach Day conventions
- Knowledge skills are `user-invocable: false` and preloaded through the agent's `skills:` list.
- Every skill gets a one-sentence "what" plus a "Use when …" sentence.
- Facts change: a skill states rules; the evidence and quotes live in `knowledge/<agent>/docs/` with source links.

Gaps: the page's tail (troubleshooting "Skill not triggering") was summarized, not read verbatim. No name length limit is documented.
