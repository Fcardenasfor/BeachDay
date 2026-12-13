// Example 2: table-driven boundary tests with Vitest (test.each), testing the reference scorer in
// knowledge/beach-scoring-analyst/examples/scoring.ts at, just below and just above each threshold.
// Run (from knowledge/): npx vitest run qa-engineer/examples/02-vitest
import { describe, expect, test } from "vitest";
import { isUnusable, scoreDay, type Hour } from "../../../beach-scoring-analyst/examples/scoring.ts";

const nice: Hour = { localHour: 9, wmo: 1, rainPct: 5, gustMph: 15, windMph: 8, feelsLikeF: 85, cloudPct: 20, waveFt: 1.5, waterF: 82 };
const day = (at: number, patch: Partial<Hour>) => Array.from({ length: 24 }, (_, h) => ({ ...nice, localHour: h, ...(h === at ? patch : {}) }));

describe("hour gates", () => {
  test.each([
    { case: "gust just below", patch: { gustMph: 31.9 }, unusable: false },
    { case: "gust at threshold", patch: { gustMph: 32 }, unusable: true },
    { case: "gust above", patch: { gustMph: 40 }, unusable: true },
    { case: "thunderstorm 95", patch: { wmo: 95 }, unusable: true },
    { case: "slight hail 96", patch: { wmo: 96 }, unusable: true },
    { case: "heavy thunderstorm 97", patch: { wmo: 97 }, unusable: true },
    { case: "heavy hail 99", patch: { wmo: 99 }, unusable: true },
    { case: "violent showers 82", patch: { wmo: 82 }, unusable: false },
    { case: "unknown gust (null)", patch: { gustMph: null }, unusable: false },
  ])("$case -> unusable=$unusable", ({ patch, unusable }) => {
    expect(isUnusable({ ...nice, ...patch })).toBe(unusable);
  });
});

describe("day caps", () => {
  test.each([
    { feels: 104.9, waves: 5.9, verdict: "Great beach day" },
    { feels: 105, waves: 1.5, verdict: "Fair" },
    { feels: 85, waves: 6, verdict: "Fair" },
    { feels: 110, waves: 7, verdict: "Fair" }, // two caps don't stack below Fair
  ])("feels $feels °F, waves $waves ft -> $verdict", ({ feels, waves, verdict }) => {
    const hours = day(13, { feelsLikeF: feels }).map((h) => (h.localHour === 15 ? { ...h, waveFt: waves } : h));
    expect(scoreDay(hours).verdict).toBe(verdict);
  });

  test("storm hours: one is not enough, two are", () => {
    expect(scoreDay(day(12, { wmo: 97 })).verdict).not.toBe("No — thunderstorms");
    const two = day(12, { wmo: 97 }).map((h) => (h.localHour === 13 ? { ...h, wmo: 95 } : h));
    expect(scoreDay(two).verdict).toBe("No — thunderstorms");
  });

  test("storms outside the 9-17 window don't count", () => {
    const evening = day(18, { wmo: 97 }).map((h) => (h.localHour === 19 ? { ...h, wmo: 97 } : h));
    expect(scoreDay(evening).verdict).toBe("Great beach day");
  });
});
