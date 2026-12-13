# Playwright and service workers

Source: https://playwright.dev/docs/service-workers (retrieved 2026-12-13 from microsoft/playwright docs/src/service-workers-js-python.md).

- **"Service workers are only supported on Chromium-based browsers."** Run SW and offline tests in the Chromium project only, and mark them that way.
- Disable SWs when they get in the way of other tests: `use: { serviceWorkers: 'block' }`.
- `context.serviceWorkers()` lists workers, and `context.waitForEvent('serviceworker')` waits for one to register.
- Network events and routing: requests made **by** the service worker go through `context.route`, not `page.route`.
- **Known limitation (copied):** "Requests for updated Service Worker main script code currently cannot be routed". Test SW updates against a real local server, not routes.

## Beach Day pattern
1. Serve the built app from a local server (`webServer` in config).
2. Load it, wait for `navigator.serviceWorker.ready`, then reload so the page is controlled.
3. `context.setOffline(true)` and reload. Assert that the shell renders and the "offline" label shows.
4. Assert that `caches.keys()` holds only the `beachday-*` caches, and that `/api/*` is never in any cache.

(`knowledge/pwa-mobile-engineer/examples/02-offline.e2e.mjs` does exactly this with the library API.)
