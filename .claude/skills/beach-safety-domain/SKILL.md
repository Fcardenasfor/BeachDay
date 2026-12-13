---
name: beach-safety-domain
description: "Beach weather and safety knowledge for Beach Day scoring and copy: EPA UV categories, NOAA heat index bands, Beaufort wind, the NWS lightning 30-minute rule, NWS rip-current risk, Florida beach flags and Healthy Beaches thresholds, and honest uncertainty wording. Use when setting thresholds, writing verdict reasons or safety text."
user-invocable: false
---

# Beach weather and safety domain

Sources and full threshold table: `docs/01-beach-day-scoring.md` §3.

## Reference scales
- **UV (EPA):** 0–2 Low, 3–5 Moderate, 6–7 High, 8–10 Very High, 11+ Extreme. A Miami summer midday is often 10–11. UV is an **advisory, not a score penalty**.
- **Heat index (NOAA/NWS):** 80–89 °F caution (very warm), 90–104 extreme caution (hot), 105–129 danger (very hot), ≥ 130 extreme danger. Chart values assume shade; full sun can add up to 15 °F. Beach Day uses `apparent_temperature`. At ≥ 105 °F the verdict is capped at Fair.
- **Wind (Beaufort, mph):** 8–12 gentle breeze, 13–18 moderate (sand starts blowing), 19–24 fresh, 25–31 strong, 32–38 near gale. Gusts ≥ 32 mph make the hour unusable.
- **Lightning (NWS):** "When thunder roars, go indoors." Wait 30 minutes after the last thunder. WMO codes 95, 96, 97 and 99 in ≥ 2 window hours mean the verdict is "No — thunderstorms".
- **Waves:** ≥ 6 ft caps the verdict at Fair (rough surf). Label this "surf roughness" only.

## What we never do (D2)
- **No rip-current proxy.** Never estimate, score, colour or icon rip-current risk from waves, swell or wind. Always link to the **NWS Miami Surf Zone Forecast**, which gives official rip-current risk (Low/Moderate/High). Even at Low risk, rips occur near groins, jetties, reefs and piers.
- Don't present Beach Day as an official warning, a flag status or a water-quality report.

## Official links shown on every beach screen
1. NWS Miami Surf Zone Forecast (rip-current risk, surf, UV, thunderstorms).
2. Local beach flag status. Florida's uniform flag program: green low hazard, yellow medium, red high, double red water closed, purple dangerous marine life.
3. Florida DOH Healthy Beaches (enterococci advisories: 0–35 good, 36–70 moderate, ≥ 71 poor per 100 mL).

## Wording rules
- Explain every verdict with its top factors: "Good: light breeze, 20% chance of showers after 3 pm."
- Speak in chances: "Showers likely after 2 pm", not "It will rain at 2 pm".
- South Florida summer storms are short and afternoon-heavy. Suggest a best time window rather than writing off the day.
- Always include a safety line: "Swim near a lifeguard. Check the NWS surf forecast and beach flags."
- Units: °F, mph, ft. Write abbreviations out for screen readers where helpful.
