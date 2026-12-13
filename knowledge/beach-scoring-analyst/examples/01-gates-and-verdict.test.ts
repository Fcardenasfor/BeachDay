// Example 1: table-driven boundary tests for the gates and verdict bands.
// Run: node --experimental-strip-types --test 01-gates-and-verdict.test.ts
// What good looks like: test each threshold at, just below and just above its value;
// pin the 97 regression; show nulls are neither 0 nor ideal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { comfort, isUnusable, scoreDay, type Hour } from "./scoring.ts";

const nice: Hour = { localHour: 9, wmo: 1, rainPct: 5, gustMph: 15, windMph: 8, feelsLikeF: 85, cloudPct: 20, waveFt: 1.5, waterF: 82 };
const day = (patch: (h: number) => Partial<Hour>) =>
  Array.from({ length: 24 }, (_, h) => ({ ...nice, localHour: h, ...patch(h) }));

test("every thunderstorm code makes an hour unusable, including 97 (heavy thunderstorm)", () => {
  for (const wmo of [95, 96, 97, 99]) assert.equal(isUnusable({ ...nice, wmo }), true, `code ${wmo}`);
  for (const wmo of [3, 61, 82]) assert.equal(isUnusable({ ...nice, wmo }), false, `code ${wmo}`);
});

test("regression: two hours of code 97 give 'No — thunderstorms'", () => {
  const r = scoreDay(day((h) => (h === 14 || h === 15 ? { wmo: 97 } : {})));
  assert.equal(r.verdict, "No — thunderstorms");
});

test("one storm hour is not enough for 'No', but that hour is excluded from the best block", () => {
  const r = scoreDay(day((h) => (h === 10 ? { wmo: 95 } : {})));
  assert.notEqual(r.verdict, "No — thunderstorms");
  assert.ok(r.bestStart !== null && r.bestStart >= 11, `best block avoids 10:00, got ${r.bestStart}`);
});

test("gust gate boundary: 31.9 usable, 32 unusable", () => {
  assert.equal(isUnusable({ ...nice, gustMph: 31.9 }), false);
  assert.equal(isUnusable({ ...nice, gustMph: 32 }), true);
});

test("heat cap: feels-like 104 keeps Great, 105 caps at Fair", () => {
  assert.equal(scoreDay(day((h) => (h === 13 ? { feelsLikeF: 104 } : {}))).verdict, "Great beach day");
  const capped = scoreDay(day((h) => (h === 13 ? { feelsLikeF: 105 } : {})));
  assert.equal(capped.verdict, "Fair");
  assert.match(capped.reasons.join(" "), /in the shade/);
});

test("surf cap: 6 ft waves cap at Fair and the reason says 'surf', never 'rip'", () => {
  const r = scoreDay(day((h) => (h === 16 ? { waveFt: 6 } : {})));
  assert.equal(r.verdict, "Fair");
  assert.doesNotMatch(r.reasons.join(" "), /rip/i);
});

test("verdict bands at 80/60/40", () => {
  // Rain at 70% scores 0 on a 0.25 weight while every other part is 1.0, so the score is 75 (Good).
  assert.equal(scoreDay(day(() => ({ rainPct: 70 }))).verdict, "Good");
  assert.equal(scoreDay(day(() => ({}))).verdict, "Great beach day");
});

test("nulls are left out, not scored as 0 or as ideal", () => {
  assert.equal(comfort({ ...nice, waveFt: null, waterF: null }), 100); // remaining parts all ideal
  assert.equal(comfort({ ...nice, rainPct: null, waveFt: null, windMph: null, feelsLikeF: null }), null); // < 50% weight left
});
