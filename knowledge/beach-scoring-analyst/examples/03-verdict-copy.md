# Example 3: verdict and safety copy that is honest

What good looks like: every verdict has a reason a person can check. Safety wording points to the official source. Nothing claims knowledge we don't have, such as rip currents, flags or water quality.

## Worked case: South Beach, Sun 13 Dec 2026 (real fixture, scored by `02-score-real-fixture.ts`)
Inputs at the best block, 1–4 pm: feels like 79–80 °F, wind 19–20 mph with gusts to 27 mph, waves 3.6–3.9 ft, water 78 °F, clouds 41–59%, rain chance 6–22%.
Scorer output: `Good`, score 74, best start 13:00.

**Card copy**
> **Good** · Best time 1 pm – 4 pm
> Breezy: wind 20 mph, gusts to 27 mph · Surf roughness: waves about 4 ft · Water 78 °F
> Forecast guidance only. Check lifeguard flags and the NWS Surf Zone Forecast before swimming. [NWS Surf Zone Forecast]

Why this is good:
- The two weakest factors (wind, waves) are named with numbers and units.
- "Surf roughness" is used, not "rip risk". Decision D2 forbids rip-current estimates.
- The safety line and the link are always present, even on a "Great" day.

## Contrast table
| Situation | Good copy | Bad copy (and why) |
| --- | --- | --- |
| 2+ storm hours (codes 95/96/97/99) | **No — thunderstorms.** Storms likely from 2 pm. When thunder roars, go indoors. | "Rain later" (it hides the lightning hazard) |
| Feels like 106 °F | **Fair** · Feels like 106 °F in the shade; full sun feels hotter. Drink water, take shade breaks. | "Hot!" (no number; ignores that the NOAA chart is for shade) |
| Waves 6.5 ft | **Fair** · Rough surf up to 6.5 ft. Swim only near lifeguards. | "Dangerous rip currents" (we can't know that; link NWS instead) |
| Calm, 1 ft waves | **Great beach day** · Calm water, light wind. | "Safe to swim" (we never claim safety; flags decide) |
| Marine data missing | **Good** · Surf data unavailable for this beach. | Showing waves as 0 ft (a null is not calm) |
| Data 3 h old, offline | **Good** · Updated 3 h ago — you're offline | No age shown (stale data looks current) |

## Wording rules
- Use plain words and numbers with units: °F, mph, ft.
- Never use colour alone. The verdict word is always text.
- Never write "safe", "rip current risk", "green flag" or "water quality good".
- Advice copy cites its source: NOAA heat chart (shade), NWS (lightning, surf zone), Florida DEP (flags).
