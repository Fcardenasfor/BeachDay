# Open-Meteo terms, limits and attribution

Source: https://open-meteo.com/en/terms (retrieved 2026-12-13). Quotes are copied from the page.

## Free API: non-commercial terms
- "Less than 10'000 API calls per day, 5'000 per hour and 600 per minute."
- "You may only use the free API services for non-commercial purposes."
- "You accept to the CC-BY 4.0 licence". Attribution is therefore required: show "Weather data by Open-Meteo.com" with a link.
- "We reserve the right to block applications and IP addresses that misuse our service without prior notice."
- **"Rate limits are applied by IP addresses and application. If you are using providers like Vercel, Netlify, Render, or Google Sheets you might be rate-limited earlier then expected."**
- Monthly limit (plan table): "300.000 calls / month" for Free / Open-Access.

## What counts as non-commercial (copied examples)
- Allowed: "Private or non-profit websites or apps that do not have subscriptions or advertising." "Voluntary donations, including contributions through a tip jar, are permitted."
- Commercial: "Websites or apps that have subscriptions or display advertisements." Commercial use needs a paid API plan, which uses a `customer-` server prefix and an `apikey`.

## Privacy note
"For troubleshooting purposes, we keep webserver log files that may contain sensitive information such as geographical coordinates ... All log files will be deleted after a period of 90 days." Beach coordinates aren't personal data, but we never send a user's own location.

## Consequences for Beach Day
1. **Call Open-Meteo from the browser, not from Netlify Functions.** Shared Netlify IPs hit the limits early (quoted above). Each visitor's own IP carries their calls.
2. Cache responses (see [time-zones-and-caching.md](time-zones-and-caching.md)). Don't poll.
3. Keep the app free of ads and subscriptions, or buy a plan.
4. Show the attribution on the About screen and in the footer.
