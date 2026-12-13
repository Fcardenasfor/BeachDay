---
name: vitest-unit-contract-testing
description: "How Beach Day writes unit, contract and function tests with Vitest: table-driven boundary tests, recorded Open-Meteo fixtures, schema-drift checks, mocked fetch for Claude, GitHub and Supabase, signed test JWTs for the auth guard, and handler tests with Request objects. Use when writing or reviewing Vitest tests."
user-invocable: false
---

# Vitest unit, contract and function tests

Strategy: `docs/05-testing-accessibility.md` §1–3.

## Layout
- `src/**/x.test.ts` for unit tests beside the code, or `tests/unit/`.
- `tests/fixtures/openmeteo/<case>.json` plus `<case>.meta.json` (request URL, date, notes).
- `tests/functions/` for Netlify Function handler tests.
- Run with `npm test`. CI fails on any failing or `.only` test. Never skip or delete a failing test to get green.

## Unit tests (scoring and parsing)
- Use table-driven tests with `it.each`. Cover each threshold **at, just below and just above** the boundary, using the exported constants.
- Golden cases: calm winter day, stormy summer afternoon, cold front (north wind, 6–8 ft seas), heat wave, all-null marine data, DST-change day.
- Assert the reasons and verdict text order, not just numbers.

## Contract tests
- Fixtures must pass the zod schemas.
- Nightly live smoke test (tag `@live`, excluded by default) fetches one beach and checks the schema. A failure means the API drifted, so report it rather than loosening the schema silently.

## Function tests
- Import the handler and call it with `new Request(url, { method, headers, body })` and a minimal context `{ ip, ... }`.
- Mock outbound `fetch` (msw or `vi.stubGlobal("fetch", ...)`) for `api.anthropic.com`, `api.github.com` and `<project-ref>.supabase.co`. **No test may call the real Claude API, write to the real repo or touch a real Supabase project.**
- Auth (D6): sign test tokens with a local ES256 key pair and a local JWKS (jose), as in `knowledge/supabase-auth-engineer/examples/02-auth-guard/`. Never use a real project key; placeholders only (`sb_publishable_TESTONLY...`).
- Blobs: use the local Netlify Blobs sandbox through `@netlify/vite-plugin` or `netlify dev`, or inject a fake store behind an interface.
- Must-have cases:
  - Auth (D6, every protected function): 401 for missing, malformed, expired, bad-signature, wrong-`iss`, wrong-`aud` tokens; 403 for role `user` or no profile row; 200 for `super_admin`; the role lookup sends the publishable key as `apikey` and the caller token as `Authorization`; foreign Origin → 403. (Superseded by D6: bad password, lockout, tampered cookie, CSRF mismatch.)
  - RLS: the SQL suite in `knowledge/supabase-auth-engineer/examples/01-profiles-rls/` runs on PGlite (no network).
  - Allow-list: traversal, encoded `..`, backslashes, case tricks, denied paths, too many files, oversized file, secret-like content.
  - Approve: requires `super_admin`, records the user id (never the email) in the commit message; happy path, double approve, head moved but file unchanged, head moved with the file changed (stale), GitHub 409/422.
  - Chat: SSE framing, refusal, step cap, `propose_change` never writes to GitHub.
  - Jobs: idempotent re-invocation, time and step caps.
- Snapshot every endpoint's responses and assert that no env var value appears in them.

## Style
- Use Arrange/Act/Assert. One behaviour per test, with the test name stating it.
- Use fake timers for time logic. Pass `now` explicitly to pure functions.
