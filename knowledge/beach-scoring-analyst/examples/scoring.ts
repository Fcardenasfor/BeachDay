// A small, faithful implementation of docs/01 §3.3 (v1 algorithm) as pure functions.
// It is a reference for what good looks like: thresholds in one config object, gates before
// comfort, nulls handled explicitly, and every verdict carrying its reasons.
// Not the app's code; src/scoring/ is owned by beach-scoring-analyst and frontend-engineer.

export const CONFIG = {
  thunderCodes: new Set([95, 96, 97, 99]), // Open-Meteo docs: US models report 95 and 97; 96/99 only with hail models
  gustUnusableMph: 32,                     // Beaufort force 7, near gale
  feelsLikeCapF: 105,                      // NOAA "Very Hot" lower bound
  waveCapFt: 6,
  weights: { rain: 0.25, waves: 0.20, wind: 0.15, feels: 0.15, sky: 0.15, water: 0.10 },
} as const;

export interface Hour {
  localHour: number; wmo: number | null; rainPct: number | null; gustMph: number | null; windMph: number | null;
  feelsLikeF: number | null; cloudPct: number | null; waveFt: number | null; waterF: number | null;
}
export type Verdict = "Great beach day" | "Good" | "Fair" | "Poor" | "No — thunderstorms";
export interface DayResult { verdict: Verdict; score: number | null; bestStart: number | null; reasons: string[] }

/** 1 at `good`, 0 at `bad`, linear between. Works for both directions. */
export const lin = (v: number, good: number, bad: number) =>
  Math.min(1, Math.max(0, (v - bad) / (good - bad)));

export const isUnusable = (h: Hour) =>
  (h.wmo !== null && CONFIG.thunderCodes.has(h.wmo)) || (h.gustMph !== null && h.gustMph >= CONFIG.gustUnusableMph);

/** Comfort 0-100. Missing inputs are left out and the remaining weights are renormalised (never treated as 0 or ideal). */
export function comfort(h: Hour): number | null {
  const parts: [number, number][] = [];
  const w = CONFIG.weights;
  if (h.rainPct !== null) parts.push([w.rain, h.wmo !== null && h.wmo >= 61 ? 0 : lin(h.rainPct, 10, 70)]);
  if (h.waveFt !== null) parts.push([w.waves, lin(h.waveFt, 2, 6)]);
  if (h.windMph !== null) parts.push([w.wind, lin(h.windMph, 12, 25)]);
  if (h.feelsLikeF !== null) {
    const f = h.feelsLikeF;
    parts.push([w.feels, f < 80 ? lin(f, 80, 65) : f > 90 ? lin(f, 90, 105) : 1]);
  }
  if (h.cloudPct !== null) parts.push([w.sky, lin(h.cloudPct, 30, 90)]);
  if (h.waterF !== null) parts.push([w.water, lin(h.waterF, 80, 68)]);
  const total = parts.reduce((s, [wt]) => s + wt, 0);
  if (total < 0.5) return null; // too little data to score honestly
  return Math.round((parts.reduce((s, [wt, v]) => s + wt * v, 0) / total) * 100);
}

const band = (s: number): Verdict => (s >= 80 ? "Great beach day" : s >= 60 ? "Good" : s >= 40 ? "Fair" : "Poor");
const ORDER: Verdict[] = ["No — thunderstorms", "Poor", "Fair", "Good", "Great beach day"];
const capAt = (v: Verdict, cap: Verdict) => (ORDER.indexOf(v) > ORDER.indexOf(cap) ? cap : v);

/** Scores the 9:00-17:00 window (the caller clips it to sunrise+1h..sunset-1h). */
export function scoreDay(hours: Hour[]): DayResult {
  const win = hours.filter((h) => h.localHour >= 9 && h.localHour < 17);
  const reasons: string[] = [];
  const storms = win.filter((h) => h.wmo !== null && CONFIG.thunderCodes.has(h.wmo)).length;
  if (storms >= 2) return { verdict: "No — thunderstorms", score: null, bestStart: null, reasons: ["Thunderstorms forecast — when thunder roars, go indoors"] };

  // Best 3-hour block of usable, scorable hours.
  let best: { start: number; avg: number } | null = null;
  for (let i = 0; i + 3 <= win.length; i++) {
    const block = win.slice(i, i + 3);
    if (block.some(isUnusable)) continue;
    const scores = block.map(comfort);
    if (scores.some((s) => s === null)) continue;
    const avg = (scores as number[]).reduce((a, b) => a + b, 0) / 3;
    if (!best || avg > best.avg) best = { start: block[0]!.localHour, avg };
  }
  if (!best) return { verdict: "Poor", score: null, bestStart: null, reasons: ["No 3-hour stretch with usable conditions"] };

  let verdict = band(best.avg);
  const maxFeels = Math.max(...win.map((h) => h.feelsLikeF ?? -Infinity));
  const maxWave = Math.max(...win.map((h) => h.waveFt ?? -Infinity));
  const maxGust = Math.max(...win.map((h) => h.gustMph ?? -Infinity));
  if (maxFeels >= CONFIG.feelsLikeCapF) { verdict = capAt(verdict, "Fair"); reasons.push(`Feels like ${Math.round(maxFeels)} °F in the shade — dangerous heat`); }
  if (maxWave >= CONFIG.waveCapFt) { verdict = capAt(verdict, "Fair"); reasons.push(`Rough surf up to ${maxWave} ft — swim only near lifeguards`); }
  if (maxGust >= CONFIG.gustUnusableMph) reasons.push(`Gusts up to ${Math.round(maxGust)} mph in some hours`);
  return { verdict, score: Math.round(best.avg), bestStart: best.start, reasons };
}
