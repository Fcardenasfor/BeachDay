// Example 2: validate real responses with zod, then merge forecast and marine data into hourly rows.
// Run: node --experimental-strip-types 02-parse-and-merge.ts   (needs `npm install` in knowledge/)
// What good looks like:
//   - Check for the documented error shape {error: true, reason} first.
//   - Validate units: refuse data whose units aren't the ones we asked for.
//   - Arrays must all match `time` in length. Nulls stay null and never become 0.
//   - Convert m -> ft and °C -> °F in one place.
//   - Turn local ISO strings into absolute instants with utc_offset_seconds.
//   - Join forecast and marine by timestamp, not by array index.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "zod";

const num = z.number().nullable();
const ApiError = z.object({ error: z.literal(true), reason: z.string() });

const Forecast = z.object({
  latitude: z.number(), longitude: z.number(), utc_offset_seconds: z.number().int(), timezone: z.string(),
  hourly_units: z.object({ temperature_2m: z.literal("°F"), wind_speed_10m: z.literal("mp/h"), precipitation: z.literal("inch") }),
  hourly: z.object({
    time: z.array(z.string()), temperature_2m: z.array(num), apparent_temperature: z.array(num),
    precipitation_probability: z.array(num), weather_code: z.array(num), wind_speed_10m: z.array(num),
    wind_gusts_10m: z.array(num), uv_index: z.array(num), is_day: z.array(num),
  }),
}).refine((d) => Object.values(d.hourly).every((a) => a.length === d.hourly.time.length), "hourly arrays differ in length");

const Marine = z.object({
  utc_offset_seconds: z.number().int(),
  hourly_units: z.object({ wave_height: z.literal("m"), sea_surface_temperature: z.literal("°C") }),
  hourly: z.object({
    time: z.array(z.string()), wave_height: z.array(num), wave_period: z.array(num), sea_surface_temperature: z.array(num),
  }),
}).refine((d) => Object.values(d.hourly).every((a) => a.length === d.hourly.time.length), "hourly arrays differ in length");

/** "2026-12-13T09:00" + offset -18000 -> epoch ms. The docs say the offset is fixed for the whole response. */
export function localIsoToEpoch(iso: string, utcOffsetSeconds: number): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Unexpected time format: ${iso}`);
  const [, y, mo, d, h, mi] = m.map(Number) as number[];
  return Date.UTC(y!, mo! - 1, d!, h!, mi!) - utcOffsetSeconds * 1000;
}
const mToFt = (m: number | null) => (m == null ? null : Math.round(m * 3.28084 * 10) / 10);
const cToF = (c: number | null) => (c == null ? null : Math.round((c * 9 / 5 + 32) * 10) / 10);

export interface HourRow {
  epochMs: number; localTime: string; airF: number | null; feelsLikeF: number | null; rainPct: number | null;
  wmo: number | null; windMph: number | null; gustMph: number | null; uv: number | null; isDay: boolean;
  waveFt: number | null; wavePeriodS: number | null; waterF: number | null;
}

export function parse<T>(schema: z.ZodType<T>, json: unknown, label: string): T {
  const err = ApiError.safeParse(json);
  if (err.success) throw new Error(`${label}: Open-Meteo error: ${err.data.reason}`);
  return schema.parse(json);
}

export function merge(fJson: unknown, mJson: unknown): HourRow[] {
  const f = parse(Forecast, fJson, "forecast");
  const m = parse(Marine, mJson, "marine");
  const marineByTime = new Map(m.hourly.time.map((t, i) => [localIsoToEpoch(t, m.utc_offset_seconds), i]));
  return f.hourly.time.map((t, i) => {
    const epochMs = localIsoToEpoch(t, f.utc_offset_seconds);
    const j = marineByTime.get(epochMs); // undefined if marine has no row for that hour
    return {
      epochMs, localTime: t,
      airF: f.hourly.temperature_2m[i] ?? null, feelsLikeF: f.hourly.apparent_temperature[i] ?? null,
      rainPct: f.hourly.precipitation_probability[i] ?? null, wmo: f.hourly.weather_code[i] ?? null,
      windMph: f.hourly.wind_speed_10m[i] ?? null, gustMph: f.hourly.wind_gusts_10m[i] ?? null,
      uv: f.hourly.uv_index[i] ?? null, isDay: f.hourly.is_day[i] === 1,
      waveFt: j === undefined ? null : mToFt(m.hourly.wave_height[j] ?? null),
      wavePeriodS: j === undefined ? null : (m.hourly.wave_period[j] ?? null),
      waterF: j === undefined ? null : cToF(m.hourly.sea_surface_temperature[j] ?? null),
    };
  });
}

// --- run against the real recorded fixtures ---
const dir = new URL("./fixtures/", import.meta.url);
const fJson = JSON.parse(readFileSync(new URL("south-beach-forecast.json", dir), "utf8"));
const mJson = JSON.parse(readFileSync(new URL("south-beach-marine.json", dir), "utf8"));
const rows = merge(fJson, mJson);

assert.equal(rows.length, 48); // 2 days x 24 h
assert.equal(new Date(rows[0]!.epochMs).toISOString(), "2026-12-13T05:00:00.000Z"); // local midnight EST = 05:00Z
assert.ok(rows.every((r) => r.waveFt === null || r.waveFt >= 0));
const noon = rows.find((r) => r.localTime === "2026-12-13T12:00")!;
assert.ok(noon.isDay && noon.waterF !== null && noon.waterF > 60 && noon.waterF < 90, "plausible Miami water temp");

// The documented error shape is turned into a clear error.
assert.throws(() => merge({ error: true, reason: "Cannot initialize WeatherVariable" }, mJson), /Open-Meteo error/);
// Unit drift is caught: a Celsius response is refused.
const celsius = structuredClone(fJson); celsius.hourly_units.temperature_2m = "°C";
assert.throws(() => merge(celsius, mJson));
// Array length mismatch is caught.
const short = structuredClone(mJson); short.hourly.wave_height.pop();
assert.throws(() => merge(fJson, short), /differ in length/);

console.log("noon row:", noon);
console.log("02-parse-and-merge: all checks passed");
