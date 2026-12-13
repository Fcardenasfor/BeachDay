# Using the Messages API
Source: https://platform.claude.com/docs/en/build-with-claude/working-with-messages.md (retrieved 2026-12-13)

## Key facts
- Stateless: "By default, the Messages API is stateless, so you send the full conversation history with each request."
- Request fields seen on this page: `model`, `max_tokens` (examples use 1024), `messages` (content is a string or an array of blocks), `system` (top-level instruction field). Other request fields appear on other pages: `tools` and `tool_choice` (tool pages), `stream: true` (streaming page), `thinking` (e.g. `{"type": "adaptive", "display": "summarized"}`, streaming page), and `output_config.task_budget` (named only, as an advisory budget across an agentic loop). `output_config`/`effort` details were not on the pages read.
- Sampling: `temperature`, `top_p`, `top_k` are not supported on Claude 4.7+ models (Haiku 5.5 included, by the page's model rule). Non-default values return a 400 error. Omit them.
- Response fields: `id`, `type` ("message"), `role` ("assistant"), `content` (array of blocks), `model`, `stop_reason`, `stop_sequence`, `usage`.
- `usage` fields shown: `input_tokens`, `output_tokens`. Thinking tokens are billed as output tokens.
- `stop_reason` values named on the pages read: `end_turn` (normal finish), `max_tokens` (response may lack a text block; raise `max_tokens` and resend), `refusal` (also carries a `stop_details` object), and `tool_use` (on tool pages). The page says for other values: "Send the request again or report the failure." The full list is on the linked "Stop reasons and fallback" page, which was NOT fetched.
- Multi-turn: keep prior assistant `content` unchanged, including `thinking` and `tool_use` blocks. Add the next `user` message.
- Prefill (assistant message last): Haiku 5.5 is not in the "Claude 4.5 and earlier" group, so a prefill returns a 400 error. Use the top-level `system` field instead.
- Mid-conversation system messages (`"role": "system"` after a user turn) work on Haiku 5.5. The first message cannot be system.
- Message threads (beta) can keep server-side state; a thread expires 5 minutes after the last stored response, so the app should keep the full history.
- Images: `base64`, `url`, or `file` source; media types `image/jpeg`, `image/png`, `image/gif`, `image/webp`.
- Read text blocks by `type`, not position.

## Code shapes from the page
- Copied (TypeScript basic call):
  const message = await anthropic.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 1024,
    messages: [{ role: "user", content: "Hello, Claude" }]
  });
- Copied (system field):
  system: "Answer with only the letter of the correct option."
- Adapted (block lookup, from the page's answer-extraction example):
  const text = message.content.find((block) => block.type === "text")?.text;

## Notes for Beach Day
- The function must resend the whole conversation each call. Netlify functions hold no state, so the client or a store must supply the history.
- Do not rely on prefill for a streamed chat reply on Haiku 5.5; put format instructions in `system`.
- Do not send `temperature`, `top_p` or `top_k`. Branch on `stop_reason` (`max_tokens` means the reply was cut off; `refusal` needs its own handling).

---
How this note was obtained: read from the official Claude API docs (platform.claude.com, Markdown versions of the pages) on 2026-12-13. Quoted text is verbatim; "Notes for Beach Day" are our own translation.
