// Example 3: relay a Claude stream to the browser as our own small SSE protocol, with the SDK's
// stream helper against a fake streaming Messages API.
// Run: node --experimental-strip-types --test 03-sse-relay.test.ts
// What good looks like (../docs/claude-streaming-events.md):
//   - forward only text deltas as `event: token`; ignore ping and unknown events gracefully
//   - finish with `event: done` carrying stop_reason; on an in-stream error emit `event: error` (no stack, no key)
//   - set SSE headers; one JSON object per data line
import { test } from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";

const sse = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

/** What a Netlify Function would return: a streaming Response the browser reads with EventSource/fetch. */
export function relay(client: Anthropic, prompt: string): Response {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: string, d: unknown) => controller.enqueue(enc.encode(sse(e, d)));
      try {
        const stream = client.messages.stream({ model: "claude-opus-5-5", max_tokens: 1024, output_config: { effort: "low" }, messages: [{ role: "user", content: prompt }] });
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") send("token", { text: ev.delta.text });
        }
        const final = await stream.finalMessage();
        send("done", { stop_reason: final.stop_reason, output_tokens: final.usage.output_tokens });
      } catch (e) {
        const overloaded = e instanceof Anthropic.APIError && /overloaded/i.test(e.message);
        send("error", { message: overloaded ? "Claude is busy right now. Try again in a minute." : "Something went wrong talking to Claude." });
      } finally { controller.close(); }
    },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}

// ---------- fake streaming API (wire format from the streaming docs) ----------
function fakeStream(events: [string, unknown][]) {
  return (async () => new Response(events.map(([e, d]) => sse(e, d)).join(""), { status: 200, headers: { "content-type": "text/event-stream" } })) as any;
}
const start = ["message_start", { type: "message_start", message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 12, output_tokens: 1 } } }] as [string, unknown];
const block = ["content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }] as [string, unknown];
const delta = (t: string) => ["content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } }] as [string, unknown];

async function readEvents(res: Response) {
  const text = await res.text();
  return text.trim().split("\n\n").map((chunk) => {
    const [e, d] = chunk.split("\n"); return { event: e!.slice(7), data: JSON.parse(d!.slice(6)) };
  });
}

test("text deltas become token events; ping and unknown events are ignored; done carries stop_reason", async () => {
  const client = new Anthropic({ apiKey: "k", maxRetries: 0, fetch: fakeStream([
    start, ["ping", { type: "ping" }], block, delta("South Beach "), ["some_future_event", { type: "some_future_event" }], delta("looks good."),
    ["content_block_stop", { type: "content_block_stop", index: 0 }],
    ["message_delta", { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 7 } }],
    ["message_stop", { type: "message_stop" }],
  ]) });
  const res = relay(client, "hi");
  assert.equal(res.headers.get("content-type"), "text/event-stream; charset=utf-8");
  const evs = await readEvents(res);
  assert.deepEqual(evs, [
    { event: "token", data: { text: "South Beach " } },
    { event: "token", data: { text: "looks good." } },
    { event: "done", data: { stop_reason: "end_turn", output_tokens: 7 } },
  ]);
});

test("an in-stream overloaded_error becomes a friendly error event", async () => {
  const client = new Anthropic({ apiKey: "k", maxRetries: 0, fetch: fakeStream([
    start, block, delta("Partial"), ["error", { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }],
  ]) });
  const evs = await readEvents(relay(client, "hi"));
  assert.deepEqual(evs.at(0), { event: "token", data: { text: "Partial" } });
  assert.deepEqual(evs.at(-1), { event: "error", data: { message: "Claude is busy right now. Try again in a minute." } });
});
