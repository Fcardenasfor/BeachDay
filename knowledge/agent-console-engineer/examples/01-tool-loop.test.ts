// Example 1: the Agent Console's manual tool-use loop with the official SDK (@anthropic-ai/sdk),
// run against a fake Messages API (custom `fetch`), so no key or network is needed.
// Run: node --experimental-strip-types --test 01-tool-loop.test.ts
// What good looks like (see ../docs/claude-tool-use-loop.md and the claude-messages-api skill):
//   - model claude-opus-5-5, explicit effort, no temperature/top_p, adaptive thinking left on by default
//   - server-side refusal fallbacks enabled ("default"), and stop_reason "refusal" handled
//   - strict tools with additionalProperties:false; one tool call per turn
//   - append response.content unchanged; tool_result blocks first, one per tool_use, is_error on failure
//   - hard cap on iterations (the 60 s function limit); Claude can only PROPOSE, never commit
import { test } from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";

const TOOLS = [
  {
    name: "get_beach_forecast", strict: true,
    description: "Returns today's Beach Day verdict for one beach id from the app's own scorer. Read-only. Use it before suggesting changes to scoring thresholds so the proposal reflects current output.",
    input_schema: { type: "object" as const, properties: { beach_id: { type: "string", enum: ["south-beach", "crandon-park", "hollywood-beach"] } }, required: ["beach_id"], additionalProperties: false },
  },
  {
    name: "propose_change", strict: true,
    description: "Proposes a set of file edits for the lead to review. Nothing is committed: the lead must press Approve in the console. Only paths under src/, public/, tests/ or docs/ are accepted; anything else is rejected.",
    input_schema: {
      type: "object" as const, additionalProperties: false, required: ["summary", "files"],
      properties: {
        summary: { type: "string" },
        files: { type: "array", items: { type: "object", additionalProperties: false, required: ["path", "content"], properties: { path: { type: "string" }, content: { type: "string" } } } },
      },
    },
  },
];

type Proposal = { summary: string; files: { path: string; content: string }[] };
const ALLOWED = /^(src|public|tests|docs)\/[\w./-]+$/;

/** Executes one tool call. Returns tool_result content; throws to signal is_error. */
function runTool(name: string, input: any, proposals: Proposal[]): string {
  if (name === "get_beach_forecast") return JSON.stringify({ beach: input.beach_id, verdict: "Good", score: 74, best: "1 pm – 4 pm" });
  if (name === "propose_change") {
    const bad = (input as Proposal).files.filter((f) => !ALLOWED.test(f.path) || f.path.includes(".."));
    if (bad.length) throw new Error(`Rejected paths: ${bad.map((f) => f.path).join(", ")}. Only src/, public/, tests/ and docs/ may be changed.`);
    proposals.push(input);
    return `Proposal #${proposals.length} saved. The lead will review it; do not claim it is committed.`;
  }
  throw new Error(`Unknown tool ${name}`);
}

export async function chatTurn(client: Anthropic, system: string, history: Anthropic.Beta.BetaMessageParam[], maxIterations = 6) {
  const proposals: Proposal[] = [];
  const messages = [...history];
  for (let i = 0; i < maxIterations; i++) {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5", max_tokens: 4096, system, messages, tools: TOOLS,
      output_config: { effort: "medium" },
      tool_choice: { type: "auto", disable_parallel_tool_use: true },
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    });
    if (res.stop_reason === "refusal") return { text: "Claude declined this request.", proposals, messages };
    messages.push({ role: "assistant", content: res.content }); // unchanged, including thinking blocks
    if (res.stop_reason !== "tool_use") {
      const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      return { text, proposals, messages };
    }
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const block of res.content) {
      if (block.type !== "tool_use") continue;
      try { results.push({ type: "tool_result", tool_use_id: block.id, content: runTool(block.name, block.input, proposals) }); }
      catch (e) { results.push({ type: "tool_result", tool_use_id: block.id, content: (e as Error).message, is_error: true }); }
    }
    messages.push({ role: "user", content: results }); // tool_result blocks only (they must come first)
  }
  return { text: "Stopped after too many tool calls. Try a narrower request.", proposals, messages };
}

// ---------- fake Messages API ----------
function fakeClaude(script: object[]) {
  const requests: any[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    assert.ok(new URL(u).pathname === "/v1/messages", u);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("anthropic-beta"), "server-side-fallback-2026-07-01");
    requests.push(JSON.parse(String(init?.body)));
    const body = script[requests.length - 1];
    assert.ok(body, "more requests than scripted");
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json", "request-id": "req_test" } });
  };
  return { fetch, requests };
}
const msg = (content: object[], stop_reason: string) => ({ id: "msg_x", type: "message", role: "assistant", model: "claude-opus-5-5", content, stop_reason, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } });

test("loop: read tool, rejected proposal, corrected proposal, final answer", async () => {
  const { fetch, requests } = fakeClaude([
    msg([{ type: "text", text: "Checking today first." }, { type: "tool_use", id: "toolu_1", name: "get_beach_forecast", input: { beach_id: "south-beach" } }], "tool_use"),
    msg([{ type: "tool_use", id: "toolu_2", name: "propose_change", input: { summary: "tighten gusts", files: [{ path: ".claude/agents/qa-engineer.md", content: "x" }] } }], "tool_use"),
    msg([{ type: "tool_use", id: "toolu_3", name: "propose_change", input: { summary: "Lower gust gate to 30 mph", files: [{ path: "src/scoring/config.ts", content: "export const GUST = 30;\n" }] } }], "tool_use"),
    msg([{ type: "text", text: "I proposed lowering the gust gate to 30 mph. Review it and press Approve if it looks right." }], "end_turn"),
  ]);
  const client = new Anthropic({ apiKey: "test-key", fetch: fetch as any, maxRetries: 0 });
  const out = await chatTurn(client, "You are beach-scoring-analyst.", [{ role: "user", content: "Should we be stricter on gusts?" }]);

  assert.equal(requests.length, 4);
  assert.match(out.text, /press Approve/);
  assert.equal(out.proposals.length, 1);
  assert.equal(out.proposals[0]!.files[0]!.path, "src/scoring/config.ts");

  const r0 = requests[0];
  assert.equal(r0.model, "claude-opus-5-5");
  assert.deepEqual(r0.output_config, { effort: "medium" });
  assert.equal(r0.fallbacks, "default");
  assert.ok(!("temperature" in r0) && !("top_p" in r0), "sampling params are not sent");
  assert.ok(r0.tools.every((t: any) => t.strict === true && t.input_schema.additionalProperties === false));

  // Request 3 carries the error result for the protected path, first in the user message.
  const last = requests[2].messages.at(-1);
  assert.equal(last.role, "user");
  assert.equal(last.content[0].type, "tool_result");
  assert.equal(last.content[0].tool_use_id, "toolu_2");
  assert.equal(last.content[0].is_error, true);
  // The assistant turn was appended unchanged (text + tool_use).
  assert.deepEqual(requests[1].messages[1].content.map((b: any) => b.type), ["text", "tool_use"]);
});

test("refusal stop_reason is handled before reading content", async () => {
  const { fetch } = fakeClaude([{ ...msg([], "refusal"), stop_details: { type: "refusal", category: "cyber" } }]);
  const client = new Anthropic({ apiKey: "k", fetch: fetch as any, maxRetries: 0 });
  const out = await chatTurn(client, "s", [{ role: "user", content: "x" }]);
  assert.equal(out.text, "Claude declined this request.");
});

test("iteration cap stops a runaway loop", async () => {
  const loop = msg([{ type: "tool_use", id: "t", name: "get_beach_forecast", input: { beach_id: "south-beach" } }], "tool_use");
  const { fetch, requests } = fakeClaude(Array(10).fill(loop));
  const client = new Anthropic({ apiKey: "k", fetch: fetch as any, maxRetries: 0 });
  const out = await chatTurn(client, "s", [{ role: "user", content: "x" }], 3);
  assert.equal(requests.length, 3);
  assert.match(out.text, /too many tool calls/);
});
