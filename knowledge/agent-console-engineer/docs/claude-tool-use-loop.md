# Tool use overview / Define tools / Handle tool calls / Strict tool use
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview.md, https://platform.claude.com/docs/en/agents-and-tools/tool-use/implement-tool-use.md, https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls.md, https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use.md (all retrieved 2026-12-13)

## Key facts
- Note: the `implement-tool-use.md` URL returned the content of the "Define tools" page (its own url field is .../tool-use/define-tools). No separate implement page was read.
- Tool fields: `name` (must match `^[a-zA-Z0-9_-]{1,128}$`), `description` ("detailed plain text"; the page advises at least 3-4 sentences), `input_schema` (JSON Schema object), optional `input_examples` (each must validate; about 100 tokens for flat examples, 200 for nested), optional `strict`.
- `strict: true` (top-level on the tool): "Tool `input` strictly follows the `input_schema`" and tool `name` is always valid. It uses grammar-constrained sampling. The page's examples set `additionalProperties: false`. Not accepted on computer/browser toolset entries. Schemas are cached up to 24 hours. PHI must not appear in schemas.
- Loop: (1) response has `stop_reason: "tool_use"` and `tool_use` blocks with `id`, `name`, `input`; (2) run each tool; (3) append the response `content` unchanged as an `assistant` message; (4) add a `user` message with one `tool_result` per `tool_use` block, "even if the tool failed"; (5) send again with the same `tools`; repeat while `stop_reason` is `tool_use`.
- `tool_result` fields: `type: "tool_result"`, `tool_use_id`, `content` (optional; string or blocks of `text`, `image`, `document`, `search_result`), `is_error` (optional; set `true` "if the tool failed or the call was invalid").
- Ordering: tool_result blocks must come FIRST in the user message content; any text goes after them. Results must immediately follow the tool_use message.
- Error handling: send `content` with a message and `"is_error": true`. The page recommends instructive messages and limiting retries, since Claude may call the tool again. Server tools have no `is_error`.
- `tool_choice` options: `auto` (default when tools are provided; supports `disable_parallel_tool_use: true`), `any` (must use one of the tools), `tool` (`{"type": "tool", "name": ...}`), `none` (default without tools).
- Forced choice (`any`/`tool`): the response starts with the tool call (no preceding text, no `thinking` block).
- Model restrictions: `any` and `tool` return a 400 error on Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1, Mythos 5.1. Manual extended thinking (`thinking: {type: "enabled"}`) errors on `any`/`tool`. The page says Haiku 5.5 is not in the 400 list and "accept[s] it" with adaptive thinking, though a forced call skips thinking. Haiku 5.5 is not explicitly tested on the page.
- Changing `tool_choice` invalidates cached message blocks (prompt caching).
- Tool-use system prompt overhead for Haiku 5.5: 286 tokens (auto/none), 406 tokens (any/tool).

## Code shapes from the page
- Adapted from the overview TypeScript loop:
  const toolUse = response.content.find((b) => b.type === "tool_use")!;
  messages.push(
    { role: "assistant", content: response.content },
    { role: "user", content: [{ type: "tool_result", tool_use_id: toolUse.id, content: weather }] }
  );
- Copied (tool_choice, one call per turn):
  tool_choice: { type: "auto", disable_parallel_tool_use: true }
- Copied (error result, from handle-tool-calls):
  { "type": "tool_result", "tool_use_id": "toolu_01A09q90qw90lq917835lq9", "content": "ConnectionError: the weather service API is not available (HTTP 500)", "is_error": true }
- Adapted (strict tool, from strict-tool-use):
  { name: "get_weather", description: "...", strict: true,
    input_schema: { type: "object", properties: { location: { type: "string" } }, required: ["location"], additionalProperties: false } }

## Notes for Beach Day
- Use `strict: true` with `additionalProperties: false` on each tool so the function does not need a validate-and-retry path. The page lists Haiku 5.5 among supported models.
- Each loop iteration is a separate, fully resent request, so every round trip eats into the 60 s limit. Cap the number of iterations and use `disable_parallel_tool_use: true` to keep each turn to one call.
- Store the streamed `tool_use` blocks exactly as received (with `id`), and reply with `tool_result` blocks whose `tool_use_id` matches. Send `is_error: true` for failures instead of throwing.

---
How this note was obtained: read from the official Claude API docs (platform.claude.com, Markdown versions of the pages) on 2026-12-13. Quoted text is verbatim; "Notes for Beach Day" are our own translation.
