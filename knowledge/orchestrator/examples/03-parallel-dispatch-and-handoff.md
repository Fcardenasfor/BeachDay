# Parallel dispatch and hand-off routing (worked example)

## Wave 2 of the plan: two Agent calls in ONE message
Both briefs stand alone, because the subagent sees none of this conversation (sub-agents doc: "fresh, isolated context window").

**Call 1 → `open-meteo-integration`**
```
Goal: Typed Open-Meteo client for one beach (forecast + marine), validated with zod.
Context: docs/decisions.md D1; ADR-0001; knowledge/open-meteo-integration/ (read all first).
You may edit: src/data/openMeteo.ts, tests/fixtures/   Do not edit: anything else (src/types.ts is read-only, owned by software-architect).
Inputs: src/types.ts (HourRow, Result).
Done when: `npm test -- src/data` passes on the recorded South Beach fixtures; forecast_days sent explicitly on both calls; timezone=America/New_York.
Hand-off: Summary · Files changed · Tests run (paste output) · Decisions/assumptions · Open issues · Needs from other experts
```

**Call 2 → `beach-scoring-analyst`** (same message, so it runs in parallel; disjoint paths)
```
Goal: Pure scoreDay(rows) → DayResult with safety gates and comfort score.
Context: docs/01-beach-day-scoring.md §gates; D2 (no rip-current estimate, link the NWS); knowledge/beach-scoring-analyst/.
You may edit: src/scoring/   Do not edit: anything else.
Inputs: src/types.ts.
Done when: table-driven boundary tests pass, including WMO 95/96/97/99 → Unsafe and gust 32 mph.
Hand-off: (same six headings)
```

## Routing a "Needs from other experts" item
The scoring hand-off came back with:
> Needs from other experts: open-meteo-integration, is `wind_gusts_10m` hourly available in mph when `wind_speed_unit=mph`?

The orchestrator does **not** let experts talk directly. It forwards one focused question:

**→ `open-meteo-integration`** (resume or a new short brief)
```
Question from beach-scoring-analyst: does wind_speed_unit=mph also convert wind_gusts_10m?
Answer with evidence from your knowledge folder (docs or recorded fixtures); no code changes.
```
Answer: "Yes. The recorded fixture `examples/fixtures/south-beach-forecast.json`, requested with `wind_speed_unit=mph`, has `hourly_units.wind_gusts_10m = "mp/h"`." That is evidence, not memory. The orchestrator passes it back to the scoring analyst and records it in the plan's Decisions section.

## Checking a hand-off before marking done
| Check | T3 hand-off |
| --- | --- |
| Test output pasted, not just "tests pass" | ✅ 15/15 |
| Only allowed paths changed (`git diff --stat`) | ✅ src/scoring/ only |
| Decisions don't conflict with docs/decisions.md | ✅ |
| Open issues routed | ✅ forwarded above |
| Reviewer assigned | software-architect (types) → pending |

Status stays **in review** until the reviewer signs off. It is not done on the expert's word alone.
