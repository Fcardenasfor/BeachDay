// Example 2: type-check a function against the real @netlify/functions types, then call it as Netlify would.
// Run: node --experimental-strip-types 02-run-function.ts
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("./02-function/", import.meta.url));
execFileSync("npx", ["tsc", "-p", dir], { stdio: "inherit" }); // throws on any type error
console.log("tsc: chat.mts type-checks against @netlify/functions Config/Context");

const mod = await import("./02-function/chat.mts");
assert.deepEqual(mod.config.path, "/api/chat");
assert.equal(mod.config.method, "POST");
assert.ok(mod.config.rateLimit.windowSize <= 180, "Netlify: windowSize maximum is 180 s");

const waited: Promise<unknown>[] = [];
const context = { requestId: "req_123", waitUntil: (p: Promise<unknown>) => waited.push(p) } as any;
const ok = await mod.default(new Request("https://beachday.example/api/chat", { method: "POST", body: JSON.stringify({ text: "hi" }) }), context);
assert.equal(ok.headers.get("content-type"), "text/event-stream; charset=utf-8");
const text = await ok.text();
assert.match(text, /event: token\ndata: \{"text":"Hello from Beach Day\."\}/);
assert.match(text, /"requestId":"req_123"/);
assert.equal(waited.length, 1);
const bad = await mod.default(new Request("https://beachday.example/api/chat", { method: "POST", body: "{}" }), context);
assert.equal(bad.status, 400);
console.log("02-run-function: handler streams SSE, validates input, uses waitUntil");
