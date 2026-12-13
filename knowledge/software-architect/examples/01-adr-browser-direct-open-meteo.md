# ADR-0001: The browser calls Open-Meteo directly

- **Status:** Accepted (worked example of a good ADR)
- **Date:** 2026-12-13
- **Deciders:** software-architect; reviewed by open-meteo-integration and security-engineer
- **Related:** D1 (static front end + Netlify Functions only), D4 (Netlify Free)

## Context
Beach Day needs hourly weather and marine data for one beach at a time. We could call Open-Meteo from the browser or proxy it through a Netlify Function.
- Open-Meteo's free API needs no key, allows CORS, and limits requests **per IP** (open-meteo-integration/docs/terms-and-limits.md).
- On D4, function invocations and bandwidth are capped, and every proxied call would share Netlify's egress IPs. That spends our function quota and collects everyone's rate limit on one IP.
- No secret is involved, so a server hop adds no security.

## Decision
The browser fetches `api.open-meteo.com/v1/forecast` and `marine-api.open-meteo.com/v1/marine` directly. Responses are validated with zod in `src/data/`, cached by the service worker (network-first, falling back to the last good copy), and scored in the browser.

## Consequences
- ✅ No function invocations for the main app, so the app works on the Free plan at any traffic.
- ✅ Works offline with the last saved forecast; staleness is labelled.
- ⚠️ CSP `connect-src` must list both Open-Meteo hosts (netlify-engineer owns `_headers`).
- ⚠️ If Open-Meteo ever requires a key, this ADR is superseded: move the calls to a function and record a new ADR.
- ❌ Rejected: a proxy function with Blobs caching. More moving parts, and it shares one IP's rate limit.

## What makes this a good ADR
It is short and lists the decision's real constraints with links to evidence. It names the trigger that would reverse it and the files that change as a result.
