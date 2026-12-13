# 02 — Making Beach Day installable (iPhone and Android), and when a native wrapper is needed

Researched 2026-12-13. Main sources: MDN's PWA guides, WebKit's iOS 16.4 announcement, Capacitor docs (links at the end).

---

## 1. Minimum requirements (MDN, "Making PWAs installable")

A web app is installable when:

1. **It has a web app manifest**, linked from *every* page:
   ```html
   <link rel="manifest" href="/manifest.webmanifest">
   ```
2. **The manifest has the members Chromium browsers (Chrome, Samsung Internet, Edge) require:**
   - `name` or `short_name`
   - `icons` including a **192px** and a **512px** icon
   - `start_url`
   - `display` and/or `display_override`
   - `prefer_related_applications` must be `false` or absent
   - `id` is not required but MDN recommends always including it (iOS uses it too, see §3).
3. **It is served over HTTPS** (or `localhost` / `127.0.0.1` in development). Netlify serves every site and deploy preview over HTTPS, so this is free.

A service worker is **not** listed by MDN as an install requirement, but Beach Day needs one anyway for offline use (and older Chrome install heuristics looked for a fetch handler). Ship one.

### Recommended manifest for Beach Day

```json
{
  "id": "/",
  "name": "Beach Day — South Florida",
  "short_name": "Beach Day",
  "description": "Is today a good beach day? Forecasts for South Florida beaches.",
  "start_url": "/?source=pwa",
  "scope": "/",
  "display": "standalone",
  "background_color": "#fdf6e3",
  "theme_color": "#0077b6",
  "lang": "en-US",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "screenshots": [
    { "src": "/screenshots/today.png", "sizes": "1080x1920", "type": "image/png", "form_factor": "narrow", "label": "Today's verdict" }
  ]
}
```

Notes:
- `description` and `screenshots` are shown **in the Android install prompt only** (MDN), and make the prompt far more convincing.
- Keep `start_url` inside `scope`. The Agent Console (`/console`) can stay inside the same scope; it is gated by Supabase Auth plus the `super_admin` role, checked in every function (D6; see `04-agent-console.md` and `06-supabase-auth.md`). The auth return pages `/auth/callback` and `/auth/reset` also sit inside this scope (see §4.1).
- Serve the manifest with `Content-Type: application/manifest+json` (Netlify `_headers` or `netlify.toml` headers).

### HTML head additions

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0077b6">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
```

Do **not** add `user-scalable=no` or `maximum-scale=1`: it blocks zoom and fails accessibility (see `05-testing-accessibility.md`).

---

## 2. Android

From MDN:
- **Chrome on devices with Google Mobile Services, and Samsung Internet on Samsung devices**, install PWAs as **WebAPKs**: a real launcher entry, app switcher entry and entry in system settings.
- Firefox, Edge, Opera (and Chrome/Samsung without GMS) add a **browser-badged home-screen shortcut** that opens in the browser.

Prompting install from our own UI (MDN lists three mechanisms, newest first):
1. The declarative `<install>` element (no JavaScript).
2. `navigator.install()` (programmatic).
3. The older `beforeinstallprompt` event: capture it, show our own "Install Beach Day" button, call `event.prompt()` on click. MDN says to use it only as a fallback.

`<install>` and `navigator.install()` are new; feature-detect them and fall back to `beforeinstallprompt`, then to instructions. Check current support in MDN's compatibility tables before relying on either.

Optional: list the app on Google Play by wrapping the PWA (a Trusted Web Activity). MDN points to chromeos.dev's "publish a PWA to Google Play" guide and to **PWABuilder**, which packages for Play, Microsoft Store, Meta Quest and the iOS App Store.

---

## 3. iPhone / iPad

There is **no install prompt and no `beforeinstallprompt` on iOS**. Users install from the Share menu → "Add to Home Screen". Facts that matter:

| Fact | Source |
| --- | --- |
| iOS ≤ 16.3: only Safari can add to Home Screen. iOS 16.4+: Safari, Chrome, Edge, Firefox and Orion can, from the Share menu. | MDN |
| With a manifest whose `display` is `standalone` or `fullscreen`, the Home Screen icon opens as a **web app** in its own window and app-switcher card, not in the browser. Without one, it is just a bookmark (opened in the default browser since 16.4). | WebKit blog |
| Manifest `icons` have been supported since iOS 15.4, but **`apple-touch-icon` takes precedence** if both exist. Without either, iOS generates a monogram icon. | WebKit blog |
| **Web Push** works on iOS/iPadOS 16.4+ **only for Home Screen web apps**, and permission may only be requested **in response to a user gesture** (e.g. tapping "Notify me"). Uses Apple Push Notification service; no Apple Developer Program membership needed; allow `*.push.apple.com` if you restrict push endpoints. | WebKit blog |
| The Badging API (`setAppBadge`) also works for Home Screen web apps from 16.4. | WebKit blog |
| iOS uses manifest `id` (+ the name the user chose) to identify the app, e.g. to sync Focus settings across devices. | WebKit blog |

UX consequence: detect iOS + not standalone (`!matchMedia('(display-mode: standalone)').matches && !navigator.standalone`) and show a dismissible card: "Install Beach Day: tap Share, then *Add to Home Screen*." Remember the dismissal in `localStorage`.

---

## 4. Offline and freshness (service worker)

From MDN's "Offline and background operation" guide: a service worker controls the app's pages, intercepts `fetch` events, and can serve from the Cache API. Strategy is app-specific: **cache-first** for things that rarely change, **network-first** with a cache fallback for live data.

Beach Day plan:

| Resource | Strategy |
| --- | --- |
| App shell (HTML, JS, CSS, icons, `beaches.json`) | Precache at install with a versioned cache name; cache-first. Bump the version on every deploy (build hash). |
| Open-Meteo responses | Network-first with a short timeout (e.g. 4 s), fall back to the last cached response; UI shows "Updated N h ago". |
| `/api/*` (Agent Console) | Network only. Never cache authenticated responses. |
| Any `https://<project-ref>.supabase.co` request (Auth, `/rest/v1/profiles`) | Network only (D6). Do not call `respondWith`, so it is never cached. |
| Navigations to `/auth/callback` and `/auth/reset` | Network only (D6). Never cached, and never answered with the cached-shell fallback (see §4.1). |

Background features and their reach (from MDN):
- **Push**: works on Chromium, Firefox, and iOS 16.4+ Home Screen apps. Needs a server to store subscriptions and send messages (a future "tell me when Saturday looks great" feature could use a Netlify Scheduled Function + Blobs).
- **Background Sync / Periodic Background Sync / Background Fetch**: Chromium-only in practice. Treat as progressive enhancement; do not design features that depend on them.

### 4.1 Auth and the service worker (D6)

Beach Day uses Supabase Auth with the PKCE flow. The browser client must set `flowType: 'pkce'` explicitly, because supabase-js defaults to the implicit flow. Sign-in with Google and the password-reset email both return to the site with a one-time `?code=...` (valid 5 minutes, single use) on `/auth/callback` or `/auth/reset`. Source: `knowledge/supabase-auth-engineer/docs/pkce-and-redirect-urls.md`.

Service worker rules:
- **Never cache** `/api/**`, any response from `https://<project-ref>.supabase.co`, or a navigation to `/auth/callback` or `/auth/reset`. A cached auth page could replay a spent code or hold a token. Also never cache a response that sets cookies or carries auth.
- The `fetch` handler returns early (no `respondWith`) for these requests, so the browser handles them normally. Match on `url.origin` and `url.pathname`, not on the query string.
- Do not apply the offline "cached shell" fallback to `/auth/*`. Offline, show a short "You're offline. Connect to sign in." message instead.
- Strip `code`, `state` and token parameters from any URL before it is stored or logged by the app (supabase-js removes them after the exchange; do not use them in cache keys).
- The forecast app stays usable signed out and offline. Auth is needed only for the console.
- The Supabase origin needs `connect-src` in the CSP (`netlify-engineer`). The service worker does not change that.

Needs from `netlify-engineer`: `/auth/callback` and `/auth/reset` must be served by the app shell (a rewrite to `index.html`) and by the network, never from a stale deploy.

**Installed iOS PWA and Google sign-in (device-test item, not yet verified).** In an iPhone Home Screen app, the redirect to Google and back may open in a system browser view or the system browser. The PKCE verifier is stored in the storage of the context that started sign-in, and an installed iOS web app has its own storage separate from Safari's (see §3). If the return lands in Safari, the code exchange fails because the verifier is missing. The return must land back in the installed app, with a session. Hold the result as an open item until it is tested on a real device. If it fails, fall back to email and password inside the installed app, or show the Google button only in the browser, and report back through the orchestrator. Do not weaken the PKCE flow.

---

## 5. When would we need Capacitor (or another native wrapper)?

Capacitor is "a cross-platform native runtime" that runs the same web app inside a native iOS/Android shell with a plugin API for native SDKs (Swift/Java). Use it when a requirement cannot be met by the web platform on iOS, or needs an app store:

| Need | PWA enough? | Comment |
| --- | --- | --- |
| Install icon, standalone window, offline forecasts | Yes | Covered above. |
| Push notifications ("Saturday looks great") | Yes, with caveats | iOS only after Add to Home Screen, iOS 16.4+. |
| App Store / Play Store listing for discoverability | Wrapper needed | Play: TWA via PWABuilder is lighter than Capacitor. iOS App Store: needs a native shell (Capacitor, or PWABuilder's iOS package); Apple's review rules for thin web wrappers apply. |
| Home-screen widgets, Live Activities, Apple Watch complications | No | Native only → Capacitor + native code. |
| Reliable background refresh / geofencing ("you arrived at Haulover") | No | Periodic sync is Chromium-only; background location is native-only. |
| In-app purchases / subscriptions | No (and would also break Open-Meteo's non-commercial terms) | Native store billing + paid Open-Meteo plan. |
| HealthKit, Bluetooth, NFC on iOS | No | Native. |

**Recommendation:** ship v1 as a PWA. Keep the UI framework-agnostic and the scoring in pure modules so that, if a store listing or widgets are ever required, Capacitor can wrap the same build output without a rewrite.

---

## 6. Installability checklist (for the QA agent)

- [ ] `manifest.webmanifest` served with the right content type, linked from every HTML page (including `/console`).
- [ ] Has `name`, `short_name`, `id`, `start_url`, `scope`, `display: standalone`, `theme_color`, `background_color`, 192 + 512 + maskable icons, screenshots, description.
- [ ] `apple-touch-icon` (180×180) present.
- [ ] Service worker registered; app shell loads with the network off; forecast shows cached data with a staleness label.
- [ ] Android Chrome: install offered (browser menu and our button); installs as WebAPK; opens standalone.
- [ ] iPhone Safari and Chrome: Add to Home Screen works; opens standalone; our instruction card hides in standalone mode.
- [ ] Service worker never caches `/api/**`, `https://<project-ref>.supabase.co` responses, `/auth/callback` or `/auth/reset` (check Application → Cache Storage after a sign-in and a reset, D6).
- [ ] Offline: signed-out forecast works; `/auth/*` shows the offline message, not a cached page.
- [ ] Device test (iPhone, installed from Home Screen): Continue with Google returns into the installed app with a session; password reset link lands on `/auth/reset` and works. Also Android Chrome (WebAPK).
- [ ] Lighthouse no longer audits PWAs (its PWA category was removed in Lighthouse 12 / Chrome 126), so use Chrome DevTools → Application → Manifest for warnings plus the manual checks above.

---

## Sources

- MDN, Making PWAs installable — https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- MDN, Web application manifest (reference) — https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest
- MDN, Offline and background operation — https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation
- MDN, Trigger installation from your PWA — https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Trigger_install_prompt
- WebKit, Web Push for Web Apps on iOS and iPadOS (iOS 16.4) — https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- web.dev, PWA installation / WebAPKs — https://web.dev/learn/pwa/installation
- Chrome for Developers, Lighthouse PWA audits deprecated — https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest
- Supabase, PKCE flow and redirect URLs (via `knowledge/supabase-auth-engineer/docs/pkce-and-redirect-urls.md`) — https://supabase.com/docs/guides/auth/sessions/pkce-flow
- Capacitor docs — https://capacitorjs.com/docs
- PWABuilder — https://docs.pwabuilder.com/
