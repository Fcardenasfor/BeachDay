# 01 — Use case and beach-day scoring

**Question answered:** what Beach Day does, which Open-Meteo fields it needs, and how to turn them into a "good beach day" score that is honest about what it can and cannot know.

Researched 2026-12-13 against the official Open-Meteo docs and US government sources listed at the end.

---

## 1. The use case

A South Florida resident or visitor opens the app (installed on their phone's home screen), picks a beach, and sees:

1. **Today**: a single verdict (Great / Good / Fair / Poor, or a hard "No" for lightning), the best hours to go, and the two or three reasons behind it ("light onshore breeze, 1–2 ft waves, UV extreme: reapply sunscreen").
2. **The next 6 days**: one row per day with the same verdict and an icon, so they can plan a weekend.
3. **Details on tap**: hourly temperature/feels-like, rain chance, wind and gusts, waves, sea temperature, UV, sunrise/sunset.
4. **Safety links that the app does not replace**: the NWS Miami Surf Zone Forecast (official rip current risk), local beach flag status, and the Florida Healthy Beaches water-quality page.

Seven days in total (today + 6) is chosen because the Marine API allows at most 8 forecast days (see §2.2), while the weather API allows 16.

### Candidate beaches (v1 seed list)

Coordinates below are **approximate** and must be checked on a map by whoever builds `data/beaches.json`. Put the point just offshore of the swimming area so the Marine API picks a sea grid cell.

| Beach | County | Approx. lat, lon | Notes |
| --- | --- | --- | --- |
| South Beach (Miami Beach) | Miami-Dade | 25.78, -80.13 | Atlantic-facing |
| Crandon Park (Key Biscayne) | Miami-Dade | 25.71, -80.15 | Partly sheltered; marine grid (~8 km) may not resolve it |
| Haulover Beach | Miami-Dade | 25.90, -80.12 | Inlet nearby (rip-prone near jetties) |
| Hollywood Beach | Broward | 26.01, -80.12 | |
| Fort Lauderdale Beach | Broward | 26.12, -80.10 | |
| Deerfield Beach | Broward | 26.32, -80.07 | Pier |
| Boca Raton (Red Reef / Spanish River) | Palm Beach | 26.36, -80.07 | |
| Delray Beach | Palm Beach | 26.46, -80.06 | |
| Palm Beach (Midtown) | Palm Beach | 26.70, -80.03 | |
| Jupiter Beach | Palm Beach | 26.94, -80.07 | Inlet nearby |

Store each beach as `{ id, name, county, lat, lon, facing_deg, notes, nws_surf_zone_url }`. `facing_deg` (the compass direction the beach faces, roughly 90° for this coast) lets us tell onshore from offshore wind.

---

## 2. The data: Open-Meteo

Two free endpoints, no API key, both return JSON with arrays aligned to a `time` array.

### 2.1 Weather forecast API

- Endpoint: `https://api.open-meteo.com/v1/forecast`
- Up to 16 days (`forecast_days`, default 7); hourly data starts at 00:00 local today.
- In North America the "best match" blend adds NOAA RRFS (regional, 15-minutely) on top of the global ECMWF IFS / GFS / ICON backbone. `precipitation_probability` always comes from **ensemble models at ~27 km**, so it is coarse.

Fields Beach Day needs:

| Field | Granularity | Unit (with our params) | Meaning per docs |
| --- | --- | --- | --- |
| `temperature_2m` | hourly | °F | air temperature |
| `apparent_temperature` | hourly | °F | feels-like (wind chill, humidity, solar radiation) |
| `relative_humidity_2m` | hourly | % | for an optional NWS heat index |
| `precipitation_probability` | hourly | % | chance of >0.1 mm in the *preceding* hour |
| `precipitation` | hourly | inch | sum of the *preceding* hour |
| `weather_code` | hourly | WMO code | 95 = thunderstorm, 97 = heavy thunderstorm, 96/99 = with hail (only models with a hail forecast; all others, including the US models, report 95 and 97); rain codes reflect the preceding hour |
| `cloud_cover` | hourly | % | total cloud cover |
| `wind_speed_10m` | hourly | mph | sustained wind at 10 m |
| `wind_gusts_10m` | hourly | mph | max gust in the preceding hour |
| `wind_direction_10m` | hourly | ° | direction wind comes **from** |
| `uv_index` | hourly | index | mean of preceding hour (`uv_index_clear_sky` = cloud-free) |
| `is_day` | hourly | 0/1 | daylight flag |
| `sunshine_duration` | daily | seconds | WMO definition (DNI > 120 W/m²) |
| `sunrise`, `sunset` | daily | ISO time | |
| `weather_code` | daily | WMO | most severe code of the day |
| `uv_index_max`, `precipitation_probability_max`, `temperature_2m_max`, `apparent_temperature_max`, `wind_gusts_10m_max` | daily | | daily summaries for the 7-day list |

Request parameters: `timezone=America/New_York`, `temperature_unit=fahrenheit`, `wind_speed_unit=mph`, `precipitation_unit=inch`, `forecast_days=7`.

**Timezone caveat (from the docs):** the UTC offset is resolved *at request time* and held fixed for the whole response; DST changes inside the range are ignored. Only the two DST-change weeks are affected. If that matters, request `timeformat=unixtime` and format times with `Intl.DateTimeFormat` in `America/New_York`.

Example:

```
https://api.open-meteo.com/v1/forecast?latitude=25.78&longitude=-80.13
  &hourly=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,wind_direction_10m,uv_index,is_day
  &daily=weather_code,sunrise,sunset,sunshine_duration,uv_index_max,precipitation_probability_max,temperature_2m_max,apparent_temperature_max,wind_gusts_10m_max
  &timezone=America%2FNew_York&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&forecast_days=7
```

### 2.2 Marine API

- Endpoint: `https://marine-api.open-meteo.com/v1/marine`
- `forecast_days` is documented as **0–8** in the parameter table (the prose says "up to 16 days" for some models; treat 8 as the safe maximum and verify in the first spike).
- `cell_selection` defaults to `sea` here (the weather API defaults to `land`): good, keep the default.
- Best-match combines MeteoFrance MFWAM (~8 km), ECMWF WAM (9 km), GFS Wave (0.16°/0.25°) and others.

Fields:

| Field | Unit (`length_unit=imperial`) | Meaning |
| --- | --- | --- |
| `wave_height` | ft | significant height of combined wind waves + swell |
| `wave_period` | s | mean period |
| `wave_direction` | ° | direction waves come **from** |
| `wind_wave_height`, `swell_wave_height`, `swell_wave_period` | ft / s | split of local chop vs. long-period swell |
| `sea_surface_temperature` | °C (convert; the docs list Celsius) | water temperature near the surface |
| `ocean_current_velocity` | km/h by default (mph, m/s, knots selectable) | Eulerian + waves + tides |
| `sea_level_height_msl` | ft | tides + surge relative to *mean sea level*, not chart datum |

Daily: `wave_height_max`, `wave_period_max`, `wave_direction_dominant`, `swell_wave_height_max`.

**Important caveats copied from the docs:**

- "Tides and ocean currents are computed at 0.08° (~8 km) resolution ... Accuracy at coastal areas is limited. This is not suitable for coastal navigation and does not replace your nautical almanac."
- The returned `latitude/longitude` is the grid-cell centre, possibly kilometres from the beach.
- Sea level uses mean sea level as datum, so it shows tide *timing* better than tide *height*. Use it, if at all, as "high tide around 2 pm", never as a depth.

Check the exact unit parameter names in the Marine docs' Settings panel during the spike ("Length Unit" and "Velocity Unit" are listed; SST is listed in Celsius). Convert SST in our code: °F = °C × 9/5 + 32.

### 2.3 Terms, limits, attribution (must-follow)

From https://open-meteo.com/en/terms:

- **Non-commercial only** on the free API: no ads, no subscriptions. Tip jars are allowed. If Beach Day ever monetises, it needs an Open-Meteo API subscription.
- Limits: **< 10,000 calls/day, 5,000/hour, 600/minute, 300,000/month.**
- Limits are applied **per IP and application**. The terms explicitly say apps on **Netlify, Vercel, Render** "might be rate-limited earlier than expected" because many sites share egress IPs. This drives the architecture decision in `03-architecture.md` (call Open-Meteo from the browser, not from a Netlify Function).
- Data is **CC BY 4.0**: show a visible attribution, e.g. footer "Weather data by Open-Meteo.com (CC BY 4.0). Marine data: Copernicus Marine Service (MeteoFrance), ECMWF, NOAA NCEP, DWD." with links.
- No warranty: show a short disclaimer.

The directory where this API was found (https://mcp-api.netlify.app/) gives the same rule we adopt for secrets: "APIs marked *No key* are safe to call straight from the browser"; keyed APIs belong in a server function.

---

## 3. How to score a beach day

### 3.1 Principles

1. **Score the hours people are at the beach**, not the 24-hour day. Default window: 9:00–17:00 local, clipped to sunrise+1 h … sunset−1 h. Also compute the best 3-hour block to show "Best time: 10 am – 1 pm".
2. **Safety gates first, comfort score second.** A hazard caps the verdict regardless of how nice the rest is.
3. **Explain every verdict** with the top factors; never show a bare number.
4. **Don't pretend to issue official warnings.** Rip current risk, flags and water quality come from NWS / lifeguards / Florida DOH. We link to them and label our wave factor as "surf roughness", not "rip current risk". **Decision D2 ([decisions.md](decisions.md)):** there is no rip-current proxy of any kind. Never derive a rip-current estimate from waves, swell or wind; link to the NWS Miami Surf Zone Forecast instead.
5. **Keep the scoring a pure function** (`score(beach, weather, marine, now) → result`) in `src/scoring/` so it is unit-tested and shared by the UI and any agent.

### 3.2 Thresholds and where they come from

| Factor | Bands | Source |
| --- | --- | --- |
| UV index | Low 1–2, Moderate 3–5, High 6–7, Very High 8–10, Extreme 11+. Miami averages 4 in winter, 10–11 in summer. Sand reflects ~15% and water ~10% extra UV. | EPA *A Guide to the UV Index*; EPA UV Index Scale |
| Heat (feels-like) | 80–89 °F Very Warm (fatigue possible), 90–104 Hot (heat cramps/exhaustion possible), 105–129 Very Hot (likely), ≥130 Extremely Hot. Chart values are **for shade**; full sun can add up to 15 °F. | NOAA/NWS Heat Index Chart |
| Wind | Beaufort: 8–12 mph gentle breeze, 13–18 moderate (small waves, whitecaps), 19–24 fresh (many whitecaps), 25–31 strong, 32–38 near gale. | NOAA WPC Beaufort Wind Scale |
| Lightning | "When thunder roars, go indoors"; wait 30 minutes after the last thunder. | NWS Lightning Safety |
| Rip currents | NWS Surf Zone Forecasts use Low / Moderate / High risk. Even at Low risk, rips "often occur in the vicinity of groins, jetties, reefs, and piers". Rips form where wave breaking varies along shore; swell periods are typically 8–20 s, wind waves < 8 s. | NWS rip current pages |
| Beach flags (Florida) | Uniform state program, four flag colours with interpretive signs (green low hazard, yellow medium hazard, red high hazard, double red water closed; purple dangerous marine life — see the DEP sign). Flags describe general surf conditions, not rip currents specifically. | Florida DEP Beach Warning Flag Program; s. 380.276 F.S. |
| Water quality | Enterococci per 100 mL: Good 0–35, Moderate 36–70, Poor ≥71; an advisory follows two consecutive results > 70. Sampled weekly or bi-weekly. | Florida DOH Healthy Beaches |

### 3.3 Proposed v1 algorithm

All thresholds live in one config file (`src/scoring/config.ts`) so a product agent can tune them without touching logic.

**Step 1 — Gates (per hour in the window):**

| Gate | Condition | Effect |
| --- | --- | --- |
| Lightning | `weather_code` ∈ {95, 96, 97, 99} | Hour is unusable. If ≥ 2 window hours are unusable → day verdict **"No — thunderstorms"**. |
| Dangerous wind | `wind_gusts_10m` ≥ 32 mph (near gale) | Hour unusable. |
| Dangerous heat | `apparent_temperature` ≥ 105 °F | Day verdict capped at **Fair**, with a heat warning. |
| Big surf | `wave_height` ≥ 6 ft | Day verdict capped at **Fair** ("rough surf, swim only near lifeguards"). |

**Step 2 — Comfort score (0–100) per hour, weighted sum of sub-scores (each 0–1):**

| Sub-score | Weight | 1.0 (ideal) | 0.0 (bad) | Notes |
| --- | --- | --- | --- | --- |
| Rain | 0.25 | precip. prob. ≤ 10% and no rain codes | ≥ 70% or code ≥ 61 (rain) | Linear between. South Florida summer storms are short, so use the **window max**, not the mean, for the daily row, and show "storms likely after 2 pm" when the probability climbs late. |
| Waves / swim | 0.20 | ≤ 2 ft | ≥ 6 ft | Subtract 0.2 when period ≥ 10 s *and* direction is onshore (long-period swell → stronger breaking). Label "surf roughness". |
| Wind | 0.15 | ≤ 12 mph sustained | ≥ 25 mph | Gusts > sustained + 10 mph subtract 0.1. Onshore wind ≥ 13 mph adds a "blowing sand / choppy" reason. |
| Feels-like | 0.15 | 80–90 °F | ≤ 65 °F or ≥ 105 °F | Product choice for a beach day; NWS bands used for warnings. |
| Sky | 0.15 | cloud cover ≤ 30% | ≥ 90% | Daily row may use `sunshine_duration / daylight`. |
| Water temperature | 0.10 | ≥ 80 °F | ≤ 68 °F | Product choice; SST is a ~8 km grid value. |

UV is **not** subtracted from the score (a sunny South Florida day almost always has high UV, and penalising it would rank cloudy days higher). It is shown as an always-visible advisory: Very High / Extreme → "Seek shade 11 am – 4 pm, reapply sunscreen" (EPA wording).

**Step 3 — Day verdict:** average of the hourly scores in the best 3-hour block (the same block shown as "Best time"), then apply gate caps.

| Score | Verdict |
| --- | --- |
| 80–100 | Great beach day |
| 60–79 | Good |
| 40–59 | Fair |
| < 40 | Poor |

**Step 4 — Reasons:** pick the two lowest sub-scores plus any gate or advisory, phrased in plain language ("Gusty: up to 28 mph", "Feels like 101 °F in the shade", "Water 84 °F").

### 3.4 Honesty and safety copy (required UI text)

- Under the verdict: "Forecast guidance only. Check lifeguard flags and the NWS Surf Zone Forecast before swimming."
- Link to NWS Miami (MFL) Surf Zone Forecast for the rip current risk; link to Florida DOH Healthy Beaches for advisories.
- Footer attribution (CC BY 4.0) as in §2.3.
- When data is stale (offline, served from cache), show "Updated 3 h ago" prominently.

### 3.5 What to validate in the first spike

1. Fetch both endpoints for every beach and confirm the Marine API returns a sea cell (not `null` arrays) for sheltered spots like Crandon Park.
2. Confirm SST unit options and the velocity unit parameter name.
3. Confirm the Marine `forecast_days` maximum.
4. Compare our verdicts against a week of NWS Surf Zone Forecasts and adjust weights (keep the log in `docs/` as an ADR).
5. Confirm Open-Meteo responses include CORS headers (needed for browser calls).

---

## Sources

- Open-Meteo Weather Forecast API docs — https://open-meteo.com/en/docs
- Open-Meteo Marine Weather API docs — https://open-meteo.com/en/docs/marine-weather-api
- Open-Meteo Terms (limits, non-commercial, CC BY 4.0) — https://open-meteo.com/en/terms ; licence — https://open-meteo.com/en/licence
- Vibe Coding API Directory (where the API was found) — https://mcp-api.netlify.app/
- EPA UV Index Scale — https://www.epa.gov/sunsafety/uv-index-scale-0 ; EPA *A Guide to the UV Index* (PDF) — https://www.epa.gov/sites/default/files/documents/uviguide.pdf
- NOAA/NWS Heat Index Chart (PDF) — https://www.noaa.gov/sites/default/files/2022-05/heatindex_chart_rh.pdf
- NOAA WPC Beaufort Wind Scale — https://www.wpc.ncep.noaa.gov/html/beaufort.shtml
- NWS Lightning Safety — https://www.weather.gov/safety/lightning-safety-overview
- NWS Surf Zone Forecasts / rip current outlooks — https://www.weather.gov/safety/ripcurrent-forecasts ; Rip Current Science — https://www.weather.gov/safety/ripcurrent-science ; Before the Beach — https://www.weather.gov/safety/ripcurrent-before
- Florida DEP Beach Warning Flag Program — https://floridadep.gov/rcp/fcmp/content/beach-warning-flag-program ; s. 380.276 F.S. — https://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0300-0399/0380/Sections/0380.276.html
- Florida DOH Beach Water Quality (Healthy Beaches) — https://www.floridahealth.gov/community-environmental-public-health/environmental-public-health/water-quality/beach-water-quality/
