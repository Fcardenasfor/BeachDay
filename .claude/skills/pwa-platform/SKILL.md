---
name: pwa-platform
description: "PWA platform knowledge for Beach Day: web app manifest requirements, icons, service worker lifecycle and caching strategy, offline behaviour, updates and installability criteria. Use when working on the manifest, service worker, offline mode or install flow."
user-invocable: false
---

# PWA platform

Source: MDN PWA guides; design in `docs/02-pwa-installability.md`.

## Installability (Chromium)
- Served over HTTPS. Netlify provides this.
- The manifest is linked with `<link rel="manifest" href="/manifest.webmanifest">` and has:
  - `name` or `short_name`, plus `id` (recommended, for example `"/"`), `start_url` and `scope`
  - `display` set to `standalone` (or `fullscreen`/`minimal-ui`)
  - icons at **192×192 and 512×512**, plus a maskable icon
  - `prefer_related_applications` absent or false
- Also include: `theme_color`, `background_color`, `description` and `screenshots` (used in the richer Android install UI).
- Serve the manifest as `application/manifest+json` through `public/_headers` (owned by `netlify-engineer`).

## Service worker (`src/sw.ts`)
- Register after load. Scope is `/`.
- Caches, versioned by build hash:
  - **App shell** (HTML, JS, CSS, icons): precache on install, cache-first, clean old caches on activate.
  - **Open-Meteo responses**: network-first with about a 4 s timeout, then the cached copy. Store the fetch time so the UI shows "Updated N min ago".
  - **`/api/*`** (console): **network-only, never cached**. It may contain session-specific data.
- Updates: on a new version, show an accessible "Update available — Reload" toast. Call `skipWaiting()` only when the user accepts.
- Navigation fallback: serve the cached shell for navigations when offline.
- Never cache responses that set cookies or carry auth, any `https://<project-ref>.supabase.co` response, or the `/auth/callback` and `/auth/reset` pages (D6).

## Offline UX
- Show the last forecast with its age and an offline badge. Disable or explain actions that need the network (console chat).
- On first visit offline, show a friendly "Connect once to load forecasts" screen.

## Install prompts
- Chromium: listen for `beforeinstallprompt`, store the event, and show the install button only after engagement (for example, after picking a beach). The `<install>` element and `navigator.install()` are newer options; feature-detect them.
- iOS has no prompt API. Show the instructions card (see the `ios-android-web-apps` skill).

## Checks
- DevTools → Application → Manifest and Service Workers.
- Playwright asserts the manifest fields, that the service worker controls the page, and that an offline reload works.
- Lighthouse removed its PWA category in v12, so don't rely on it.
