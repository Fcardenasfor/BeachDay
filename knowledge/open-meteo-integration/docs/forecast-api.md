# Open-Meteo Forecast API: the parts Beach Day uses

Source: https://open-meteo.com/en/docs (retrieved 2026-12-13). Quotes are copied from the page.

## Endpoint and request
- Endpoint: `https://api.open-meteo.com/v1/forecast`. No API key for non-commercial use.
- "By default, hourly data starts at 0:00 today and contains 168 hours. If &forecast_days=16 is set, up to 16 days of forecast can be returned."

| Parameter | Default | What the page says |
| --- | --- | --- |
| `latitude`, `longitude` | required | WGS84. "For North and South America locations use negative longitudes". Several locations can be comma-separated, and then the JSON output "changes to a list of structures". |
| `hourly` | – | Comma-separated list of variables. |
| `daily` | – | "If daily weather variables are specified, parameter timezone is required." |
| `temperature_unit` | `celsius` | `fahrenheit` converts all temperatures. |
| `wind_speed_unit` | `kmh` | Also `ms`, `mph`, `kn`. |
| `precipitation_unit` | `mm` | Also `inch`. |
| `timeformat` | `iso8601` | `unixtime` gives "seconds since 1970-01-01 00:00 UTC". |
| `timezone` | `GMT` | See [time-zones-and-caching.md](time-zones-and-caching.md). `auto` resolves the zone from the coordinates. |
| `forecast_days` | `7` | "Integer (0-16)". |
| `past_days` | `0` | 0–92. |
| `cell_selection` | `land` | `land` picks "a suitable grid-cell on land with similar elevation", `sea` "prefers grid-cells on sea", and `nearest` "selects the nearest possible grid-cell". |
| `models` | `auto` | "Per default, the best suitable weather models will be combined." |

## Hourly variables we request
| Variable | Valid time | Unit (with our unit params) | Notes from the page |
| --- | --- | --- | --- |
| `temperature_2m` | Instant | °F | |
| `apparent_temperature` | Instant | °F | Feels-like temperature, used for the heat gate. |
| `precipitation_probability` | Preceding hour | % | "Probability of precipitation with more than 0.1 mm of the preceding hour. Probability is based on ensemble weather models with 0.25° (~27 km) resolution." |
| `precipitation` | Preceding hour sum | inch | "Total precipitation (rain, showers, snow) sum of the preceding hour". |
| `weather_code` | Instant for clouds and fog, preceding hour for precipitation | WMO code | "a rain code at 14:00 reflects precipitation accumulated from 13:00 to 14:00. The rain may have stopped by 14:00." |
| `cloud_cover` | Instant | % | |
| `wind_speed_10m`, `wind_gusts_10m` | Instant | mph (shown as `"mp/h"` in `hourly_units`) | |
| `wind_direction_10m` | Instant | ° | |
| `uv_index` | – | index | |
| `is_day` | Instant | – | "1 if the current time step has daylight, 0 at night." |

Daily: `sunrise`, `sunset`, `uv_index_max`, `precipitation_probability_max`. Each is returned as arrays aligned with `daily.time`.

## WMO weather codes (copied table, abridged)
`0` clear sky · `1` mainly clear · `2` partly cloudy · `3` overcast · `45/48` fog · `51/53/55` drizzle · `61/63/65` rain (slight/moderate/heavy) · `80/81/82` rain showers (slight/moderate/violent) · **`95` Thunderstorm · `96` Thunderstorm with slight hail · `97` Heavy thunderstorm · `99` Thunderstorm with heavy hail**.

> "Codes 96 and 99 are only reported by models with an explicit hail forecast, such as DWD ICON or UKMO. All other models derive thunderstorms from instability parameters and report codes 95 and 97."

**Consequence for Beach Day:** the lightning gate must include **95, 96, 97 and 99**. The US models report 95 and 97. The page says "The API only returns numeric weather codes", so map codes to descriptions on the client.

## Response shape
- Top level: `latitude`, `longitude` ("WGS84 of the center of the weather grid-cell ... might be a few kilometres away from the requested coordinate"), `elevation`, `generationtime_ms`, `utc_offset_seconds`, `timezone`, `timezone_abbreviation`, `hourly`, `hourly_units`, `daily`, `daily_units`.
- `hourly` holds one array per variable plus a `time` array of ISO 8601 timestamps, all the same length.

## Errors
> "In case an error occurs, for example a URL parameter is not correctly specified, a JSON error object is returned with a HTTP 400 status code."
```json
{ "error": true, "reason": "Cannot initialize WeatherVariable from invalid String value tempeture_2m for key hourly" }
```
Handle `error: true` before parsing data.

## Models and update frequency (from the page's model table)
- Coverage: "Every forecast is built on a global backbone of DWD ICON, NOAA GFS and ECMWF IFS". Regional models are added where available.
- GFS & RRFS (NOAA, "Global & North America", 3–25 km): "16 days", updated "Every hour". ECMWF IFS updates "Every 6 hours".
- So refreshing a beach forecast more often than about hourly gains nothing.
