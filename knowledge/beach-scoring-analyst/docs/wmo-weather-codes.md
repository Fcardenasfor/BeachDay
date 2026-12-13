# WMO weather codes as Open-Meteo returns them

Source: https://open-meteo.com/en/docs, section "WMO Weather interpretation codes (WW)" (retrieved 2026-12-13).

| Code | Description |
| --- | --- |
| 0 | Clear sky |
| 1, 2, 3 | Mainly clear, partly cloudy, overcast |
| 45, 48 | Fog and depositing rime fog |
| 51, 53, 55 | Drizzle: light, moderate, dense |
| 56, 57 | Freezing drizzle |
| 61, 63, 65 | Rain: slight, moderate, heavy |
| 66, 67 | Freezing rain |
| 71, 73, 75, 77 | Snow, snow grains |
| 80, 81, 82 | Rain showers: slight, moderate, violent |
| 85, 86 | Snow showers |
| **95** | **Thunderstorm** |
| **96** | **Thunderstorm with slight hail** |
| **97** | **Heavy thunderstorm** |
| **99** | **Thunderstorm with heavy hail** |

> "Codes 96 and 99 are only reported by models with an explicit hail forecast, such as DWD ICON or UKMO. All other models derive thunderstorms from instability parameters and report codes 95 and 97."

> For precipitation codes, `weather_code` covers the preceding hour: "a rain code at 14:00 reflects precipitation accumulated from 13:00 to 14:00."

## Rules for scoring
- **Thunderstorm set = {95, 96, 97, 99}.** An earlier draft used {95, 96, 99}. That missed 97, which is exactly what the US models (GFS/HRRR) report for heavy storms. The bug was fixed on 2026-12-13.
- Rain sub-score 0.0 at codes ≥ 61. Drizzle (51–55) counts as light rain.
- Open-Meteo returns only numbers, so our UI maps codes to words. Keep the map next to the gate constants so they can't drift apart.
