# Netlify Functions: default limits ("time limits")

Sources (retrieved 2026-12-13):
- https://docs.netlify.com/build/functions/configuration/ (the "Default values" table)
- https://docs.netlify.com/build/functions/background-functions/
- https://docs.netlify.com/build/functions/lambda-compatibility/

| Setting | Default (copied) | Configurable? |
| --- | --- | --- |
| Memory | 1024 MB | Yes. "Allowed range: 1024 to 4096 MB" (`memory`, or `vcpu`: 2.0 → 4096 MB) |
| **Synchronous execution limit** | **60 seconds** | No |
| Scheduled execution limit | 30 seconds | No |
| **Background execution limit** | **15 minutes** | No |
| Buffered request/response payload | 6 MB (binary bodies are base64-encoded, "effectively reducing the binary request payload size limit to 4.5 MB") | No |
| Streamed response payload | 20 MB | No |
| Background request/response payload | 256 KB | No |

## Background functions (copied)
- "This feature is available on Credit-based plans, including Free, Personal, and Pro". It works on our Free plan (D4).
- "there is an initial `202` success response". The function runs "until it completes or it reaches the 15 minute execution limit".
- "If function invocation returns an error, a retry happens after one minute. If it fails again, another retry happens two minutes later." **So background jobs must be idempotent:** use a job id and an `onlyIfNew` write in Blobs.
- "Background functions don't support response streaming because they don't return responses." Pass results through Blobs and have the client poll.

## Conflict to remember
The older Lambda-compatibility page mentions a 10-second streaming limit. The current API reference and configuration page say **60 s**. Design for 60 s, stop work at about 50 s, and confirm in the first deploy (docs/03).

## Design consequences
- A Claude chat turn with tools must finish within 60 s. Cap tool iterations and `max_tokens`, and stream.
- Anything longer, such as multi-file generation, goes to a background function and reports progress through Blobs.
