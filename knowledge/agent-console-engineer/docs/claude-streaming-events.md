# Streaming messages
Source: https://platform.claude.com/docs/en/build-with-claude/streaming.md (retrieved 2026-12-13)

## Key facts
- Enable with `"stream": true`. The page says the SDK "requires streaming to avoid HTTP timeouts" for requests with large `max_tokens`.
- Event order: `message_start`, then a series of content blocks (each `content_block_start`, zero or more `content_block_delta`, `content_block_stop`), then one or more `message_delta`, then `message_stop`. `ping` events may appear anywhere.
- `message_start` carries a Message with empty `content`. Block `index` matches the position in the final `content` array.
- Some blocks arrive whole with no deltas: `redacted_thinking`, server tool results (e.g. `web_search_tool_result`), and `fallback` blocks.
- `message_delta` carries `stop_reason` and `usage`. The page warns the `usage` counts there are "cumulative".
- Delta types: `text_delta` (`text`), `input_json_delta` (`partial_json`), `thinking_delta` (`thinking`), `signature_delta` (`signature`, sent just before `content_block_stop` for thinking blocks).
- Tool input: the `tool_use` block starts with `input: {}`. `input_json_delta` `partial_json` strings concatenate to the JSON. The final `input` is always an object. Parse after `content_block_stop`. TS/Python helpers give the parsed input incrementally.
- Fine-grained streaming of tool parameter values: enable per tool with `eager_input_streaming` (Tip on the page).
- Errors: the API may send `event: error` with `data: {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}`. The page says this corresponds to HTTP 529 when not streaming. With the SDK, "the SDK ends the stream, and the code that reads the stream gets an error instead."
- Unknown event types: "your code should handle unknown event types gracefully."
- SDK helpers (TypeScript): `client.messages.stream({...})`, `.on("text", cb)`, `await stream.finalMessage()`, and `for await (const event of stream)`. Python uses `stream.text_stream`.
- Recovery (page): on Claude 4.6+, send a user message with the partial response and "Continue from where you left off." Tool use and thinking blocks cannot be partially recovered.

## Code shapes from the page
- Copied (TypeScript text streaming):
  const stream = client.messages.stream({
    model: "claude-opus-5-5", max_tokens: 256,
    messages: [{ role: "user", content: "Hello" }]
  });
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      process.stdout.write(event.delta.text);
    }
  }
- Copied (final message, TypeScript):
  const message = await stream.finalMessage();
- Copied (TypeScript `.on` helper):
  await client.messages.stream({ model: "claude-opus-5-5", max_tokens: 1024, messages: [{ role: "user", content: "Hello" }] })
    .on("text", (text) => { console.log(text); });
- Copied (wire example): event: content_block_delta / data: {"type": "content_block_delta","index": 1,"delta": {"type": "input_json_delta","partial_json": "{\"location\": \"San Fra"}}}

## Notes for Beach Day
- Pipe `text_delta` text to the client as it arrives, and wrap the stream in try/catch: the SDK throws on an in-stream `error` event, so emit an error event to the browser.
- For tool calls, accumulate `input_json_delta` strings per block index and parse JSON only at `content_block_stop`.
- Streaming keeps the connection alive, but the 60 s limit still applies to the whole function. Keep `max_tokens` modest so one reply finishes in time.

---
How this note was obtained: read from the official Claude API docs (platform.claude.com, Markdown versions of the pages) on 2026-12-13. Quoted text is verbatim; "Notes for Beach Day" are our own translation.
