# Open-Meteo Marine API: the parts Beach Day uses

Source: https://open-meteo.com/en/docs/marine-weather-api (retrieved 2026-12-13). Quotes are copied from the page.

## Endpoint and request
- Endpoint: `https://marine-api.open-meteo.com/v1/marine`.
- "responds with a JSON hourly marine weather forecast for 7 days. Time always starts at 0:00 today."

| Parameter | Default | What the page says |
| --- | --- | --- |
| `forecast_days` | the table says `5` | "Integer (0-8)". "Per default, 7 days are returned. Up to 8 days of forecast are possible." The table's default and the prose disagree, so always send `forecast_days=7` explicitly. |
| `length_unit` | `metric` | "Options metric and imperial". With `imperial`, the API converts lengths for us (verify in a spike). Our examples convert metres to feet in code instead. |
| `cell_selection` | `sea` | Same options as the forecast API (`land`, `sea`, `nearest`). The marine default is **sea**. |
| `timezone`, `timeformat`, `past_days`, `daily` | | Same semantics as the forecast API. `daily` requires `timezone`. |

## Hourly variables we request
| Variable | Unit | Notes from the page |
| --- | --- | --- |
| `wave_height` | Meter | "Wave height of significant mean, wind and swell waves. Wave directions are always reported as the direction the waves come from. 0° = From north towards south; 90° = From east". |
| `wave_period`, `swell_wave_period` | Seconds | "Period between mean, wind and swell waves." |
| `wave_direction` | ° | "Mean direction of mean, wind and swell waves". |
| `swell_wave_height` | Meter | |
| `sea_surface_temperature` | **Celsius** | "The sea surface temperature close to the water surface". There is no Fahrenheit option, so convert in code. |
| `ocean_current_velocity` (not used) | km/h (mph, m/s, knots) | "Velocity of ocean current considering Eulerian, Waves and Tides." |
| `sea_level_height_msl` (not used) | metre | Datum is global mean sea level. "This data is not suitable for coastal navigation." |

Daily aggregates exist too (`wave_height_max`, `wave_period_max`, …) as "a simple 24 hour aggregation from hourly values".

## Accuracy warnings (copied)
> "Tides and ocean currents are computed at 0.08° (~8 km) resolution using numerical models. Accuracy at coastal areas is limited. This is not suitable for coastal navigation and does not replace your nautical almanac. Use with caution!"

**Consequence for Beach Day (decision D2):** wave data feeds only "surf roughness". Never derive a rip-current estimate from it. Link to the NWS Surf Zone Forecast.

## Data sets (from the page's table, relevant rows)
- ECMWF WAM 9 km: hourly, 15 days, updated "Every 6 hours".
- NCEP GFS Wave 0.16° (~16 km), latitude 52.5°N–15°S, which covers Florida: hourly, 16 days, "Every 6 hours".
- Marine data changes at most every 6 hours, so caching it for an hour or more is safe.

## Nulls
Near coasts a grid cell can lack values. Treat `null` entries as "unavailable", never as 0. This is our rule; the page doesn't spell it out, but its accuracy warning implies it.
