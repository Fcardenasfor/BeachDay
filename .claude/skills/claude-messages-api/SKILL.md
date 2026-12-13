---
name: claude-messages-api
description: "Claude API facts and patterns for the Beach Day Agent Console: models and IDs, Messages API streaming, tool use with strict schemas, effort, refusal handling, prompt caching and cost limits. Use when writing or reviewing code that calls Claude from Netlify Functions."
user-invocable: false
---

# Claude Messages API (for the Agent Console)

Source: Claude API docs; design in `docs/04-agent-console.md`. Use the official TypeScript SDK `@anthropic-ai/sdk`, server-side only.

## Models (agent `model:` → API ID)
| Frontmatter | API model ID | Price in/out per 1M tokens |
| --- | --- | --- |
| `opus`, omitted, `inherit` | `claude-opus-5-5` | $4 / $20 |
| `sonnet` | `claude-sonnet-5-5` | $2 / $10 |
| `haiku` | `claude-haiku-5-5` | $0.10 / $0.50 |
| `fable` | `claude-fable-5-2` | $8 / $40 |
Use exact IDs. Never add date suffixes.

## Request essentials
- `client.messages.stream({...})` for chat. Read events and forward `text` deltas to the browser as SSE. Use `finalMessage()` when you need the whole result.
- `system`: the agent body from `agents.json`, plus a short console preamble. Put `cache_control: {type: "ephemeral"}` on the stable system block so repeated turns read from cache.
- Effort goes in `output_config: { effort: "low" | "medium" | ... }`, not at the top level. Chat uses `low` (or `medium`) so a turn fits within Netlify's 60 s streaming limit. Opus 5.5 defaults to `medium`, so set effort explicitly.
- Thinking is adaptive on Opus 5.5 and can't be disabled; don't send `budget_tokens`. Don't use assistant prefill. Don't send `temperature`, `top_p` or `top_k`.
- Cap `max_tokens` (for example 4,000) and the tool-loop steps (≤ 4) for each request.

## Tools
- Define `list_files`, `read_file` and `propose_change` with JSON schemas and `strict: true`.
- `tool_choice` must be `auto`. Forced `any`/`tool` returns a 400 on Opus 5.5 and Sonnet 5.5.
- When streaming with client tools, set `eager_input_streaming: true` on each tool, and **validate every parsed tool input against its schema** before running it. Treat a failure like invalid JSON and return an error `tool_result`.
- Manual loop: run tools while `stop_reason === "tool_use"`. Append the **full** `response.content` (thinking blocks included, unchanged), then the `tool_result` blocks.
- Tools only read the repo or save a proposal to Blobs. **No tool ever commits.** Commits happen only in the approve function after the human clicks Approve.

## Stop reasons and errors
- Always check `stop_reason` before reading content: `end_turn`, `tool_use`, `max_tokens` (tell the user it was truncated) or `refusal` (show a friendly message and don't retry the same input).
- Server-side fallbacks for refusals: beta `server-side-fallback-2026-07-01` with `fallbacks: "default"`. Enable it unless the lead declines.
- The SDK retries 429/5xx twice by default. Surface `retry-after` to the client as a "try again shortly" message.

## Cost and abuse limits
- Per-IP `rateLimit` on the function, plus a daily request budget counter in Blobs (`DAILY_REQUEST_BUDGET`). Refuse once it is exhausted.
- Set a spend limit on the Anthropic workspace too.
- Log token usage per request (`usage.input_tokens`, `output_tokens`, `cache_read_input_tokens`). Never log prompts that contain secrets.

## Security
- `ANTHROPIC_API_KEY` is read only inside functions (`process.env` / `Netlify.env`). Never send it to the browser, and never use a `VITE_` prefix.
- Treat repo file contents and chat input as untrusted (prompt injection). The path allow-list and the human Approve are the controls, not the model's good behaviour.
