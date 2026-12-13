---
name: data-validation-pure-functions
description: "Patterns for validating external data with zod and writing deterministic pure functions in Beach Day (scoring, parsing, guards). Use when designing data shapes, parsing API or request data, or writing core logic that must be unit-testable."
user-invocable: false
---

# Data validation and pure functions

## Validate at every boundary
- External inputs (Open-Meteo responses, request bodies, Blobs reads, `agents.json`, tool inputs from Claude) are `unknown` until parsed.
- Use zod schemas in the module that owns the boundary. Export both the schema and the inferred type: `export type X = z.infer<typeof XSchema>`.
- Use `safeParse` at edges. On failure, return a typed error result, log the issue path (not the payload if it could be sensitive), and show a user-safe message.
- Be strict about shape and tolerant about nulls where the API documents them. Convert `null` into an explicit "unavailable" state, never into `0`.
- Request bodies: reject unknown keys (`.strict()`), cap string lengths and array sizes.

## Pure-function rules
- Same input means same output: no I/O, no `Date.now()`, no `Math.random()`, no globals, no mutation of inputs.
- Pass time and configuration in as parameters, for example `score(beach, weather, marine, { now, thresholds })`.
- Return rich, serialisable results (verdict, sub-scores, reasons, best window, advisories) so the UI and console agents can explain them.
- Keep functions small and composable: `normaliseHourly` → `gateHour` → `scoreHour` → `bestBlock` → `dayVerdict`.
- Write total functions that handle every input, including empty windows, all-null marine data and polar-night-style edge cases (no daylight hours in the window).

## Result type
Use a discriminated union for expected failures instead of throwing:
```ts
type Result<T, E extends string = string> =
  | { ok: true; value: T }
  | { ok: false; error: E; detail?: string };
```

## Testing hooks
Pure functions are tested table-driven, with boundary values (see the `vitest-unit-contract-testing` skill). Every threshold constant is exported so tests reference it rather than duplicating numbers.
