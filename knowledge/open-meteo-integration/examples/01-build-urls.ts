// Example 1: build Open-Meteo Forecast and Marine URLs for one beach.
// Run: node --experimental-strip-types 01-build-urls.ts
// What good looks like:
//   - The variable lists are one constant, so tests and fixtures stay in step.
//   - Units and time zone are explicit (the docs say the defaults are celsius, kmh, mm and GMT).
//   - forecast_days is always sent (the marine docs contradict themselves on its default).
//   - Coordinates are rounded to 2 decimals, so URLs are stable cache keys.
import assert from "node:assert/strict";

export interface Beach { id: string; name: string; lat: number; lon: number }

export const FORECAST_HOURLY = [
  "temperature_2m", "apparent_temperature", "precipitation_probability", "precipitation",
  "weather_code", "cloud_cover", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m",
  "uv_index", "is_day",
] as const;
export const FORECAST_DAILY = ["sunrise", "sunset", "uv_index_max", "precipitation_probability_max"] as const;
export const MARINE_HOURLY = [
  "wave_height", "wave_period", "wave_direction", "swell_wave_height", "swell_wave_period",
  "sea_surface_temperature",
] as const;

const TZ = "America/New_York";
const round2 = (n: number) => n.toFixed(2);

export function forecastUrl(b: Beach, days = 7): string {
  if (!Number.isInteger(days) || days < 1 || days > 16) throw new RangeError("forecast_days must be 1-16");
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.search = new URLSearchParams({
    latitude: round2(b.lat), longitude: round2(b.lon),
    hourly: FORECAST_HOURLY.join(","), daily: FORECAST_DAILY.join(","),
    timezone: TZ, temperature_unit: "fahrenheit", wind_speed_unit: "mph", precipitation_unit: "inch",
    forecast_days: String(days),
  }).toString();
  return u.toString();
}

export function marineUrl(b: Beach, days = 7): string {
  if (!Number.isInteger(days) || days < 1 || days > 8) throw new RangeError("marine forecast_days must be 1-8");
  const u = new URL("https://marine-api.open-meteo.com/v1/marine");
  u.search = new URLSearchParams({
    latitude: round2(b.lat), longitude: round2(b.lon),
    hourly: MARINE_HOURLY.join(","), timezone: TZ, forecast_days: String(days),
    // cell_selection defaults to "sea" on the marine API, which is what we want; we leave it unset.
  }).toString();
  return u.toString();
}

// --- self-checks ---
const southBeach: Beach = { id: "south-beach", name: "South Beach", lat: 25.7826, lon: -80.1341 };
const f = new URL(forecastUrl(southBeach));
assert.equal(f.searchParams.get("latitude"), "25.78");
assert.equal(f.searchParams.get("longitude"), "-80.13"); // negative longitude for the Americas
assert.equal(f.searchParams.get("timezone"), "America/New_York"); // daily vars require timezone
assert.equal(f.searchParams.get("forecast_days"), "7");
assert.ok(f.searchParams.get("hourly")!.split(",").includes("weather_code"));
const m = new URL(marineUrl(southBeach));
assert.equal(m.host, "marine-api.open-meteo.com");
assert.throws(() => marineUrl(southBeach, 9), RangeError); // marine is 0-8 days
assert.throws(() => forecastUrl(southBeach, 17), RangeError); // forecast is 0-16 days
assert.equal(forecastUrl(southBeach), forecastUrl({ ...southBeach, lat: 25.7799 })); // stable cache key

console.log(forecastUrl(southBeach));
console.log(marineUrl(southBeach));
console.log("01-build-urls: all checks passed");
