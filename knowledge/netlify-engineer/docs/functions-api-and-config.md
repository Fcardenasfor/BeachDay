# Netlify Functions: handler, `Config` object, context

Sources (retrieved 2026-12-13): https://docs.netlify.com/build/functions/api/ and https://docs.netlify.com/build/functions/get-started/ (file detection).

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

## Which files become functions (shared code under `_lib/`)
Copied from "Get started with functions": "You can put the file directly in that folder or in a subdirectory; if you use a subdirectory, the entry file must be named `index` or match the subdirectory name." Examples given: `netlify/functions/hello.mts`, `netlify/functions/hello/hello.mts`, `netlify/functions/hello/index.mts`.
- **What the docs do not say:** the Get-started, Overview and Configuration pages (all read 2026-12-13) contain **no statement that underscore-prefixed folders or files are skipped**. The line "underscore folders aren't deployed as functions" in the `netlify-functions` skill and in `docs/03` §2 is therefore not backed by these pages. What is backed is the entry-file rule above.
- **Rule for Beach Day (ADR 0002):** nothing under `netlify/functions/_lib/` may be named `index.*` or `_lib.*`; also nothing directly inside `_lib/auth/` named `index.*` or `auth.*` (belt and braces for a nested directory the docs do not cover). The guard is `_lib/auth/guard.mts`. Never put a helper file directly in `netlify/functions/` (any file there is a function).
- The check `checkFunctionLayout()` in `examples/01-check-netlify-toml.ts` enforces this on a file list.
- Side effect to know: a `.js` file beats a same-named `.ts` file ("the JavaScript function is deployed and the TypeScript file is ignored").
- Re-check when `netlify dev` or the first Deploy Preview exists: the Functions tab must list only our 7 functions (`agents`, `agent-chat`, `jobs-start`, `agent-job`, `jobs-status`, `proposals`, `proposals-approve`) and nothing from `_lib`.

## Beach Day function set (D6)
All protected functions call the shared guard first (`_lib/auth/guard.mts`, 401/403/503), then the Origin check and rate limit. `auth-login` and `auth-logout` are superseded by D6 (login happens in the browser with supabase-js) and are not built.
| File | `config` |
| --- | --- |
| `netlify/functions/agents.mts` | `path: "/api/agents"`, `method: "GET"` |
| `netlify/functions/agent-chat.mts` | `path: "/api/agent-chat"`, `method: "POST"`, streaming response, `rateLimit` 10/60 s |
| `netlify/functions/proposals.mts` | `path: "/api/proposals"` list / get / reject |
| `netlify/functions/proposals-approve.mts` | `path: "/api/proposals/approve"`, `method: "POST"` |
| `netlify/functions/jobs-start.mts`, `jobs-status.mts` | sync |
| `netlify/functions/agent-job.mts` | `background: true` for long agent jobs (15 min); no user token, trusts `JOB_INVOKE_SECRET` and the Blobs job record |
