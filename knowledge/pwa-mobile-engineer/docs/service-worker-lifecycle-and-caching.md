# Service worker lifecycle, caching and serving strategies

Sources (retrieved 2026-12-13 from the official source repos mdn/content and GoogleChrome/web.dev):
- https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- https://web.dev/learn/pwa/caching
- https://web.dev/learn/pwa/serving

## Lifecycle (MDN)
1. **Register:** `navigator.serviceWorker.register("/sw.js", { scope: "/" })`. "The default scope for a service worker is the directory where the worker is located." It can be widened with the `Service-Worker-Allowed` header.
2. **Install:** "An `install` event is always the first one sent to a service worker". Use `event.waitUntil(...)` to precache; if the promise rejects, install fails.
3. **Activate:** the first SW activates immediately. "Existing documents will have to be reloaded to actually be controlled".
4. **Update:** a new version installs while the old one still controls pages. It activates only once all old-controlled pages close, unless it calls `skipWaiting()`. Its `activate` handler should delete old caches.
5. **Fetch:** "A `fetch` event fires every time any resource controlled by a service worker is fetched ... including cross-origin requests" referenced by in-scope documents. Respond with `event.respondWith(...)`.
- "Cloning the response is necessary because request and response streams can only be read once." Use `cache.put(request, response.clone())`.
- Wrap background cache writes in `event.waitUntil(...)` so the SW isn't killed mid-write.
- Always return a `Response`. MDN's example returns a 408 text response when cache and network both fail.

## What and when to cache (web.dev)
- Precache the minimum UI: the start_url HTML, the CSS, the JS needed to render, UI images, fonts, and the "Data, such as a JSON file, required to render a basic experience."
- "Your PWA should not render a browser's error message ... use your service worker to show your own messaging".
- `addAll` is atomic: "if it fails, the API couldn't download one or more resources, and it didn't modify the cache."
- "The cache storage content and eviction rules are set per origin and not per PWA". Prefix cache names (`beachday-`).
- Don't precache everything at install. Cache "after the first page load", "when the user navigates", or "when the network is idle".

## Strategies (web.dev serving)
| Strategy | web.dev description | Beach Day use |
| --- | --- | --- |
| Cache first | Serve from cache; go to the network only on a miss | Versioned static assets (hashed JS/CSS, icons) |
| Network first | "Requests a response from the network first and if none is returned, checks for response in the cache." | Open-Meteo forecast JSON (with a ~4 s timeout) |
| Stale while revalidate | Serve the cached copy now, update the cache in the background | The app shell HTML |
| Network only | No caching | `/api/*` Agent Console functions (never cache authenticated responses) |

## Beach Day rules
- Never cache `/api/*`, and never cache a non-OK response.
- When an update is waiting, show "Update available — Reload". Don't call `skipWaiting()` silently mid-session.
- The forecast cache keeps our own `fetchedAt`, so the UI can show its age (see open-meteo-integration's `time-zones-and-caching.md`).
