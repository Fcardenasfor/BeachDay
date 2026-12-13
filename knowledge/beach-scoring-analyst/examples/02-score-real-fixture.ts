// Example 2: score a real Open-Meteo day end to end, using the recorded South Beach fixtures
// from ../../open-meteo-integration/examples/fixtures (fetched 2026-12-13).
// Run: node --experimental-strip-types 02-score-real-fixture.ts
// What good looks like: the scorer takes plain numbers (units already converted), so it has no
// knowledge of Open-Meteo; the result has a verdict, a best time and human reasons.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scoreDay, comfort, type Hour } from "./scoring.ts";

const fx = new URL("../../open-meteo-integration/examples/fixtures/", import.meta.url);
const f = JSON.parse(readFileSync(new URL("south-beach-forecast.json", fx), "utf8"));
const m = JSON.parse(readFileSync(new URL("south-beach-marine.json", fx), "utf8"));
assert.equal(f.hourly_units.temperature_2m, "°F");
assert.equal(m.hourly_units.wave_height, "m");

const day = "2026-12-13";
const hours: Hour[] = f.hourly.time.flatMap((t: string, i: number) => {
  if (!t.startsWith(day)) return [];
  const j = m.hourly.time.indexOf(t); // same timezone requested for both, so local strings match
  const wave = j >= 0 ? m.hourly.wave_height[j] : null;
  const sst = j >= 0 ? m.hourly.sea_surface_temperature[j] : null;
  return [{
    localHour: Number(t.slice(11, 13)), wmo: f.hourly.weather_code[i], rainPct: f.hourly.precipitation_probability[i],
    gustMph: f.hourly.wind_gusts_10m[i], windMph: f.hourly.wind_speed_10m[i], feelsLikeF: f.hourly.apparent_temperature[i],
    cloudPct: f.hourly.cloud_cover[i],
    waveFt: wave == null ? null : Math.round(wave * 3.28084 * 10) / 10,
    waterF: sst == null ? null : Math.round((sst * 9 / 5 + 32) * 10) / 10,
  }];
});
assert.equal(hours.length, 24);

const result = scoreDay(hours);
console.log("hourly comfort 9-16:", hours.filter((h) => h.localHour >= 9 && h.localHour < 17).map((h) => `${h.localHour}:00=${comfort(h)}`).join(" "));
console.log("result:", result);
assert.ok(["Great beach day", "Good", "Fair", "Poor"].includes(result.verdict));
assert.ok(result.bestStart === null || (result.bestStart >= 9 && result.bestStart <= 14));
console.log("02-score-real-fixture: all checks passed");
