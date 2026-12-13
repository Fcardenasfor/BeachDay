---
name: netlify-functions
description: "Netlify Functions knowledge for Beach Day: the modern handler API and config object, routing, method and rateLimit settings, synchronous, streaming and background limits, retries, context fields, waitUntil and bundling extra files. Use when writing, configuring or reviewing anything in netlify/functions/."
user-invocable: false
---

# Netlify Functions

Source: Netlify docs (read 2026-12-13); design in `docs/03-architecture.md` §3 and `docs/04-agent-console.md`. Plan: **Free (D4)**. Every feature below is available on Free.

## Shape
```ts
// netlify/functions/agent-chat.mts
import type { Config, Context } from "@netlify/functions";
export default async (req: Request, context: Context) => new Response("ok");
export const config: Config = {
  path: "/api/agent-chat",
  method: ["POST"],
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
```
- Return a web `Response`. For streaming, return a `ReadableStream` body with `content-type: text/event-stream`.
- `context.ip`, `context.geo`, `context.requestId`, `context.waitUntil(promise)`. `waitUntil` is still bounded by the execution limit.
- Env vars: `Netlify.env.get("NAME")` or `process.env.NAME`, server-side only.
- Shared code lives in `netlify/functions/_lib/` (underscore folders aren't deployed as functions).
- Bundle generated data with `[functions] included_files = ["netlify/functions/_generated/**"]` in `netlify.toml`.

## Limits (design with margin)
| Type | Limit |
| --- | --- |
| Synchronous | 60 s execution, 6 MB request/response payload |
| Streaming | 60 s per current docs (an older page says 10 s; confirm with a spike), 20 MB response |
| Background (`config.background: true`) | 15 min. Returns 202 immediately, no streaming, 256 KB request payload. **Retries after 1 min and 2 min on error**, so it must be idempotent |
| Scheduled (`config.schedule`) | 30 s |
| Memory | 1024 MB default |
- `rateLimit` is enforced in code on all plans. Enforcement can lag about 10 s, so add a Blobs counter for hard budgets.

## Beach Day functions
`agents` (list), `agent-chat` (streaming), `proposals` (list/get), `approve` (commit), `jobs-start` (sync, creates a job and invokes the background function), `agent-job` (background), `jobs-status` (polling). Every protected function calls the shared guard first: the Supabase access token and the `super_admin` role on every request (D6, skill `supabase-jwt-verification`; 401/403), then the Origin check, rate limit and budget. Read `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` only; never a Supabase secret or `service_role` key.
- **Superseded by D6:** `auth-login`, `auth-logout` and the session-cookie/CSRF guard. Login, logout and password reset happen in the browser with supabase-js.

## Long work
Chat turns must finish within about 50 s (effort low, ≤ 4 tool steps, capped tokens). Anything longer becomes a job:
1. `jobs-start` (guarded) writes a Blobs record with the approver's user id and calls the background function with a secret header. The background function has no user token, so it trusts only that header and the Blobs record.
2. `agent-job` works in steps and saves progress.
3. It stops at about 13 min with `needs_continue`.
4. The client polls `jobs-status`, which reads Blobs with strong consistency.
