# Netlify Functions overview: the server half of D1

Source: https://docs.netlify.com/build/functions/overview/ (retrieved 2026-12-13).

- "With Netlify Functions, you can build full-stack applications without having to manage servers."
- "Your functions are version-controlled, built, and deployed along with the rest of your Netlify site, giving you the power of Deploy Previews and instant rollbacks".
- "A function is a file in your project that contains server-side code for responding to an event. ... Netlify hands your code the event payload, runs it in an ephemeral runtime environment". **No state survives between invocations**, so use Blobs.
- Web requests: the function "receives a `Request` and a `Context`, and returns a `Response`". The `config` object sets paths and methods.
- Integrations named on the page: Blobs, Caching, AI Gateway and Database. Beach Day uses **Blobs only** (D1: no other servers). AI Gateway would be an alternative path to Claude; it isn't chosen, because the console uses our own key and budget controls.

## Boundaries (how the architecture maps onto this)
| Concern | Where it runs | Why |
| --- | --- | --- |
| Forecast fetch + scoring | Browser | Open-Meteo limits are per IP, and shared Netlify IPs hit them early (Open-Meteo terms) |
| Claude chat, proposals, approve-to-commit | Netlify Functions | Secrets stay on the server (D1, D5) |
| Long agent jobs (> 60 s) | Background function (15 min) | Limits table in netlify-engineer's notes |
| Persistent state | Netlify Blobs | Ephemeral runtime |
