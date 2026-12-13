---
name: open-meteo-apis
description: "Open-Meteo Forecast and Marine API knowledge for Beach Day: endpoints, variables, units, time zones, forecast_days limits, grid-cell selection, nulls, rate limits, terms and attribution. Use when requesting, parsing, caching or testing Open-Meteo data."
user-invocable: false
---

# Open-Meteo Forecast and Marine APIs

Source: open-meteo.com docs (read 2026-12-13); details in `docs/01-beach-day-scoring.md` §2.

## Endpoints
- Forecast: `https://api.open-meteo.com/v1/forecast`. Up to 16 days, default 7.
- Marine: `https://marine-api.open-meteo.com/v1/marine`. Treat **8 days** as the maximum (the parameter table says 0–8).
- No API key. Call from the **browser** (D1, `docs/03` §1) because limits are per IP and Netlify IPs are shared.

## Beach Day request
- Common: `latitude`, `longitude`, `timezone=America/New_York`, `forecast_days=7`.
- Forecast hourly: `temperature_2m, apparent_temperature, precipitation_probability, precipitation, weather_code, cloud_cover, wind_speed_10m, wind_gusts_10m, wind_direction_10m, uv_index, is_day`.
- Forecast daily: `sunrise, sunset, uv_index_max, precipitation_probability_max, sunshine_duration`.
- Forecast units: `temperature_unit=fahrenheit`, `wind_speed_unit=mph`, `precipitation_unit=inch`.
- Marine hourly: `wave_height, wave_period, wave_direction, swell_wave_height, swell_wave_period, sea_surface_temperature`. Wave heights are in metres by default, so convert to feet. Sea-surface temperature is **°C**, so convert to °F. `ocean_current_velocity` is km/h by default.

## Gotchas
- **Time zone offset** is fixed at request time (`utc_offset_seconds`), so DST changes inside the window aren't reflected. Use `timeformat=unixtime` or recompute.
- **Grid cells:** forecast defaults to `cell_selection=land`, marine to `sea`. Near-shore beaches can resolve to cells some distance away, and marine arrays can contain **nulls**. Handle them as "unavailable", never as 0.
- `precipitation_probability` comes from an ensemble at about 27 km resolution. Present it as a chance, not a certainty.
- WMO weather codes: 95 (thunderstorm), 97 (heavy thunderstorm), 96 and 99 (with hail) are thunderstorms. Codes 96 and 99 come only from models with a hail forecast; all other models, including the US models, report 95 and 97, so a lightning check must include 97. Codes 61 and above are rain or showers.
- Marine data is about 8 km resolution and "not suitable for coastal navigation". Never present it as a rip-current or safety forecast (D2).

## Terms and limits
- Free API is for **non-commercial use only**.
- Limits: < 10,000 calls/day, 5,000/hour, 600/minute and 300,000/month per IP. One location with several variables is one call. Don't poll.
- Cache in the service worker (network-first with about a 4 s timeout, then fall back to the cache) and show "Updated N min ago". Refresh at most every 30–60 minutes.
- **Attribution required (CC BY 4.0):** show "Weather data by Open-Meteo.com" with a link, in the footer or about screen.

## Validation
- Parse with zod. Check that the `hourly.time` length matches every requested array. Keep raw responses as fixtures in `tests/fixtures/openmeteo/`, with a sidecar file holding the request URL and date.
- A nightly live check compares the real response shape with the schema and reports drift.
