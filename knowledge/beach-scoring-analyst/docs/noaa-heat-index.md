# NOAA Heat Index chart: bands and caveats

Source: https://www.noaa.gov/sites/default/files/2022-05/heatindex_chart_rh.pdf (NOAA/NWS Heat Index Chart, retrieved 2026-12-13). The chart points to https://www.weather.gov/jetstream/hi for the method.

## Definition (copied)
> "The 'Heat Index' is a measure of how hot weather "feels" to the body. This table uses relative humidity and air temperature to produce the "apparent temperature" or the temperature the body "feels". **These values are for shady locations only. Exposure to full sunshine can increase heat index values by up to 15°F.** Also, strong winds, particularly with very hot, dry air, can be extremely hazardous as the wind adds heat to the body."

## Classification (copied table)
| Classification | Heat index / apparent temperature | General effect on people in high-risk groups |
| --- | --- | --- |
| Extremely Hot | ≥130°F | Heat/Sunstroke HIGHLY LIKELY with continued exposure |
| Very Hot | 105°F – 129°F | Sunstroke, heat cramps, or heat exhaustion LIKELY, and heatstroke POSSIBLE with prolonged exposure and/or physical activity |
| Hot | 90°F – 104°F | Sunstroke, heat cramps, or heat exhaustion POSSIBLE with prolonged exposure and/or physical activity |
| Very Warm | 80°F – 89°F | Fatigue POSSIBLE with prolonged exposure and/or physical activity |

The chart names these groups as at risk: seniors, children, athletes and outdoor workers. Its prevention advice: drink water, no alcohol or caffeine, cool showering, wear light-weight clothing, do not leave people or pets in the car, limit afternoon outdoor time.

## Sample values from the chart (temperature °F × relative humidity → heat index °F)
| Air °F | 50% RH | 70% RH | 90% RH |
| --- | --- | --- | --- |
| 86 | 89 | 95 | 105 |
| 90 | 95 | 106 | 122 |
| 94 | 103 | 119 | 141 |

These show why South Florida summer afternoons often reach "Hot" or "Very Hot" at only 88–92 °F air temperature.

## How Beach Day uses this
- Open-Meteo's `apparent_temperature` is our "feels like" input. It is a model value, not the NWS heat index itself, so call it **"feels like"** in copy, not "heat index".
- Gate: feels-like ≥ 105 °F (the "Very Hot" lower bound) caps the day at Fair and shows a heat warning.
- Copy must mention shade: "Feels like 101 °F in the shade; full sun feels hotter." The "up to 15°F" caveat is the source for that.
