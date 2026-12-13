# Fixtures

Real responses recorded on 2026-12-13 for South Beach (25.78, -80.13). They show exactly what the API returns: the grid-cell coordinates differ from the requested ones, the units are in `hourly_units`, and the offset is in `utc_offset_seconds`.

| File | Request URL |
| --- | --- |
| `south-beach-forecast.json` | `https://api.open-meteo.com/v1/forecast?latitude=25.78&longitude=-80.13&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,wind_direction_10m,uv_index,is_day&daily=sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=America%2FNew_York&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&forecast_days=2` |
| `south-beach-marine.json` | `https://marine-api.open-meteo.com/v1/marine?latitude=25.78&longitude=-80.13&hourly=wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,sea_surface_temperature&timezone=America%2FNew_York&forecast_days=2` |

Things to notice in these responses:
- **Forecast grid cell:** the forecast cell is at 25.8148, -80.1299, about 4 km north of the requested point, because `cell_selection=land` is the default.
- **Marine grid cell:** the marine cell is at 25.7917, -80.1250, because `cell_selection=sea` is the default there.
- **Units:** the forecast wind unit is written `"mp/h"`. Marine `wave_height` is in `"m"` and `sea_surface_temperature` is in `"°C"`.
