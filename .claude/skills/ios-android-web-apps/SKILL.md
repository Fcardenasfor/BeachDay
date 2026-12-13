---
name: ios-android-web-apps
description: "How installed web apps behave on iPhone (Safari Add to Home Screen, iOS 16.4+) and Android (Chrome WebAPK, Samsung Internet): install flows, safe areas, standalone display, web push limits, icons, and when a native wrapper like Capacitor is warranted. Use when designing or building for real phones."
user-invocable: false
---

# iOS and Android web-app behaviour

Source: MDN, WebKit iOS 16.4 announcement; details in `docs/02-pwa-installability.md`.

## iPhone and iPad
- Install is manual: **Share → Add to Home Screen**. It works from Safari, and on iOS 16.4+ also from Chrome, Edge, Firefox and Orion. There's no `beforeinstallprompt`.
- Show an **install instructions card** only when: iOS, not already standalone (`matchMedia('(display-mode: standalone)')` or `navigator.standalone`), the user is engaged, and the card hasn't been dismissed. It must be dismissible, keyboard reachable and must not cover content.
- `apple-touch-icon` (180×180) takes precedence over manifest icons on iOS. Provide it.
- The manifest `id` and `start_url` are respected. `display: standalone` hides browser chrome.
- **Web Push** works only for **Home Screen apps** after a user gesture (iOS 16.4+). It's not planned for v1, because it would need a server (D1).
- Safe areas: use `viewport-fit=cover` and `env(safe-area-inset-*)` paddings so content clears the notch and home indicator.
- Each installed web app has its own storage, separate from Safari's, so the first launch after install needs the network once.

## Android
- Chrome with Google Play services, and Samsung Internet, install a **WebAPK**: a real app-drawer entry with a maskable icon. Other browsers add a shortcut.
- The install prompt can show `description` and `screenshots` from the manifest.
- Theme colour tints the status bar. Test both light and dark.

## Both
- Never block zoom (`user-scalable=no` is forbidden). Support Dynamic Type and large text with `rem` units.
- Touch targets are at least 44×44 pt. WCAG 2.2 requires a 24×24 CSS px minimum.
- Test on real devices before release: install, launch offline, rotate, VoiceOver and TalkBack.

## When a native wrapper (Capacitor) would be needed
Only for things a PWA can't do here: an App Store or Play Store listing as a hard requirement, home-screen widgets, background location or geofencing, reliable background refresh on iOS, or native in-app purchases (which would also break Open-Meteo's non-commercial terms). None of these is in scope for v1. Record any new need as an ADR.
