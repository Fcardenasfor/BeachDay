# Beaufort wind scale (NOAA Weather Prediction Center)

Source: https://www.wpc.ncep.noaa.gov/html/beaufort.shtml (retrieved 2026-12-13).

| Force | Name | Knots | mph | Land sign | Wave height and sea state (open sea) |
| --- | --- | --- | --- | --- | --- |
| 0 | Calm | 0 | 0 | Smoke rises vertically | 0 m. Like a mirror |
| 1 | Light air | 1–3 | 1–3 | Smoke drifts with air | 0.1 m (.25 ft). Ripples, no foam crests |
| 2 | Light breeze | 4–6 | 4–7 | Weather vanes become active | 0.2–0.3 m (0.5–1 ft). Small wavelets, not breaking |
| 3 | Gentle breeze | 7–10 | 8–12 | Leaves and small twigs move | 0.6–1 m (2–3 ft). Small wavelets, crests begin to break |
| 4 | Moderate breeze | 11–16 | 13–18 | Small branches sway | 1–1.5 m. Small waves becoming longer, numerous whitecaps |
| 5 | Fresh breeze | 17–21 | 19–24 | Small trees sway; waves break | 2–2.5 m (6–8 ft). Moderate waves, many whitecaps |
| 6 | Strong breeze | 22–27 | 25–31 | Large branches sway | 3–4 m (9.5–13 ft). Larger waves forming, whitecaps everywhere |
| 7 | Near gale | 28–33 | 32–38 | Whole trees sway; difficult to walk | 4–5.5 m (13.5–19 ft). Sea heaps up, white foam blown around |
| 8 | Gale | 34–40 | 39–46 | Twigs break off trees | 5.5–7.5 m (18–25 ft). Edges of crests break into spindrift |

(Forces 9–12 omitted; they never make a beach day.)

## How Beach Day uses this
| Our threshold | Beaufort basis |
| --- | --- |
| Wind sub-score 1.0 at ≤ 12 mph sustained | Top of force 3, gentle breeze |
| "Blowing sand / choppy" reason at onshore ≥ 13 mph | Force 4, numerous whitecaps |
| Wind sub-score 0.0 at ≥ 25 mph | Force 6, strong breeze |
| **Gate:** gusts ≥ 32 mph make the hour unusable | Force 7, near gale, "difficult to walk" |

The wave heights in this table describe the **open sea**. They are not the breaking waves at a South Florida beach. Don't use them to translate wind into surf; use Open-Meteo Marine `wave_height` for that.
