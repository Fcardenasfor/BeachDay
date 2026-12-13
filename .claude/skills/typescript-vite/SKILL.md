---
name: typescript-vite
description: "TypeScript and Vite conventions for Beach Day: strict compiler settings, module layout, shared types, imports, linting and build. Use when writing or reviewing any TypeScript in src/, netlify/functions/, scripts/ or tests/."
user-invocable: false
---

# TypeScript and Vite conventions

## Stack
- Vite with TypeScript. No heavy framework. Preact is allowed only through an ADR.
- Netlify Functions are `.mts` files in `netlify/functions/` using the modern `(req: Request, context: Context) => Response` API.
- Local dev uses `@netlify/vite-plugin` so functions, Blobs and env vars work under Vite, or `netlify dev`.
- Node LTS. Use ES modules everywhere (`"type": "module"`).

## Compiler settings (tsconfig)
`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitOverride: true`, `verbatimModuleSyntax: true`, `moduleResolution: "bundler"`, `target: "ES2022"`, and `lib` including `DOM` and `WebWorker` for the service worker. Functions get their own `tsconfig` with Node types.

## Code rules
- Shared types live in `src/types/` (owned by `software-architect`). Modules import types from there, never from each other's internals.
- No `any`. Use `unknown` plus validation (zod) at boundaries: API responses, request bodies, Blobs reads.
- Pure core, thin edges. `src/scoring` and helpers have no I/O, no `Date.now()` inside logic (pass `now`) and no globals.
- Named exports only. Use one module per concern. Tests sit beside the code (`*.test.ts`) or under `tests/`.
- Errors: throw typed errors inside, and convert to a user-safe message or HTTP status at the edge.
- Dates: keep Open-Meteo ISO local strings with `utc_offset_seconds`, or use `timeformat=unixtime`. Format with `Intl.DateTimeFormat` and `timeZone: "America/New_York"`.
- Use `fetch` with `AbortController` timeouts. Don't add HTTP libraries.

## Tooling
- Scripts: `dev`, `build`, `typecheck` (`tsc --noEmit`), `lint` (ESLint with typescript-eslint), `test` (Vitest), `e2e` (Playwright, `--trace off` by default).
- Formatting: Prettier defaults. Don't reformat unrelated code.
- Dependencies: minimal. Any new runtime dependency needs a reason in the hand-off, plus an ADR if it exceeds 10 KB gzipped or touches security.
- Secrets: never import env vars into front-end code. `VITE_`-prefixed vars are public by design.
