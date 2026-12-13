# Plan: first forecast card (example of a good plan file)

Goal: show today's verdict for one beach, from live Open-Meteo data, installable on iPhone.
Decisions: D1 (browser → Open-Meteo, functions only for Claude/GitHub), D2 (NWS link, no rip estimate), D4.
Phase: 3 (build: forecast app). Gate 2 evidence: ADR-0001 accepted, verdict-card spec reviewed by Wren.

The task table below is machine-checked by `02-check-plan.ts`: parallel tasks must not share paths, and dependencies must be acyclic.

```json
[
  {"id":"T1","owner":"software-architect","paths":["src/types.ts"],"deps":[],"done":"tsc --strict passes; types reviewed by open-meteo-integration"},
  {"id":"T2","owner":"open-meteo-integration","paths":["src/data/openMeteo.ts","tests/fixtures/"],"deps":["T1"],"done":"contract tests pass on recorded fixtures"},
  {"id":"T3","owner":"beach-scoring-analyst","paths":["src/scoring/"],"deps":["T1"],"done":"boundary table tests pass; WMO {95,96,97,99} gate"},
  {"id":"T4","owner":"ui-designer-apple-liquid-glass","paths":["src/styles/tokens.css"],"deps":[],"done":"contrast checker 0 failures"},
  {"id":"T5","owner":"frontend-engineer","paths":["src/ui/VerdictCard.ts","index.html"],"deps":["T2","T3","T4"],"done":"axe 0 violations; targets ≥ 44 px"},
  {"id":"T6","owner":"pwa-mobile-engineer","paths":["public/manifest.webmanifest","src/sw.ts"],"deps":["T2"],"done":"offline e2e passes"},
  {"id":"T7","owner":"qa-engineer","paths":["tests/e2e/"],"deps":["T5","T6"],"done":"playwright iphone+android green, trace off"}
]
```

## Waves (what runs in parallel)
Computed by the checker: wave 1 = T1, T4 · wave 2 = T2, T3 · wave 3 = T5, T6 · wave 4 = T7.

## Reviews
- T2, T3: reviewed by software-architect (shared types).
- T6: reviewed by security-engineer (service worker scope, and /api never cached).
- T7: qa-engineer signs off with the test output pasted here.

## Status
| Task | Status | Evidence |
| --- | --- | --- |
| T1 | done | `tsc` output, 0 errors |
| T4 | in progress | |
