# NWS rip-current guidance and why Beach Day links out

Sources (retrieved 2026-12-13):
- https://www.weather.gov/safety/ripcurrent-before ("Know BEFORE you go in the water!").
- Linked from it: https://www.weather.gov/safety/ripcurrent-forecasts (Surf Zone Forecasts) and https://watersgeo.epa.gov/beacon2/ (EPA BEACON beach advisories and closings).
- Decision D2 in `docs/decisions.md`.

## What NWS tells beachgoers (copied)
- "**Check the National Weather Service Surf Zone Forecast:** Before you leave for the beach, check the official surf zone forecasts and/or beach advisories and closings link."
- "**Know How to Swim BEFORE You Venture In**: Swimming in a pool is NOT the same as swimming at a surf beach with crashing waves, winds, and dangerous currents."
- "**Know What the Warnings Flags Mean:** ... look for beach warning flags, often posted on or near a lifeguard's stand. A green flag means water conditions are safe and other colors mean conditions are not safe."

## Related NWS pages to link from the app
| Page | URL |
| --- | --- |
| Rip Current Safety (hub) | https://www.weather.gov/safety/ripcurrent |
| Surf Zone Forecasts | https://www.weather.gov/safety/ripcurrent-forecasts |
| At the Beach | https://www.weather.gov/safety/ripcurrent-beach |
| Surviving a Rip | https://www.weather.gov/safety/ripcurrent-surviving |
| NWS Miami (MFL) office: our beaches' Surf Zone Forecast | https://www.weather.gov/mfl/ (choose "Surf Zone Forecast") |

## Rules for Beach Day (decision D2, lead decision)
1. **No rip-current estimate of any kind.** Not from wave height, period, swell direction or wind. Not as a hidden factor, and not in agent answers.
2. The wave sub-score is labelled **"surf roughness"**. Never call it "rip risk", "current" or "safe to swim".
3. Every verdict shows: "Forecast guidance only. Check lifeguard flags and the NWS Surf Zone Forecast before swimming." with a link.
4. Don't claim a green flag. Flags are set by lifeguards on the day; we can't know them.
