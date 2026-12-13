# Netlify Functions: handler, `Config` object, context

Source: https://docs.netlify.com/build/functions/api/ (retrieved 2026-12-13).

## Handler
- "A function that responds to web requests receives a `Request` ... and a `Context` object with Netlify-specific metadata. The handler returns a `Response`."
- Files go in `netlify/functions/`. `.mts` works with no extra tooling.

## Streaming (copied)
"To stream a response, return a `ReadableStream` as the `body` of the `Response`. Streaming functions have a 60-second execution limit and a 20 MB response size limit."

## Background mode (copied)
"When `config.background` is set to `true`, the platform sends a `202` response to the client immediately and the function continues running in the background, up to the background execution limit." The older way, a `-background` filename suffix, still works.

## `context.waitUntil()` (copied)
Lets the function keep running after the response is sent, "without blocking the response to the client". "Available for functions deployed on or after March 20, 2025." The work still counts against the execution time limit.

## `Config` fields
| Field | Type and meaning (copied/condensed) |
| --- | --- |
| `path` | `string \| string[]`. "Paths must begin with a forward slash." Mutually exclusive with `schedule`. |
| `excludedPath` | paths where it won't run even if `path` matches |
| `method` | `'GET' \| 'POST' \| ...` or an array. "If not set, the function runs for all supported methods." |
| `preferStatic` | runs only "when no matching static file exists" |
| `rateLimit` | `{ action: 'rate_limit' \| 'rewrite', aggregateBy: 'domain' \| 'ip' \| both, to?, windowSize (s), windowLimit }` |
| `memory` | MB number or `"2gb"`; mutually exclusive with `vcpu` |
| `background` | `boolean` |
| `schedule` | cron; "does not accept incoming web requests" |
| `region` | airport code, e.g. `'iad'` |

Context properties include `account`, `cookies`, `deploy`, `geo`, `ip`, `params`, `requestId`, `server`, `site`, `user` and `waitUntil`.

## Beach Day function set
| File | `config` |
| --- | --- |
| `netlify/functions/login.mts` | `path: "/api/login"`, `method: "POST"`, `rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"], action: "rate_limit" }` |
| `netlify/functions/chat.mts` | `path: "/api/chat"`, `method: "POST"`, streaming response, `rateLimit` 20/60 s |
| `netlify/functions/approve.mts` | `path: "/api/approve"`, `method: "POST"` |
| `netlify/functions/job-background.mts` | `background: true` for long agent jobs (15 min) |
