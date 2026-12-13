# Install prompts on Android and iOS (web.dev Learn PWA + MDN)

Sources (retrieved 2026-12-13 from the official web.dev source repo, GoogleChrome/web.dev on GitHub):
- https://web.dev/learn/pwa/installation-prompt (2022-03, updated 2022-03-14)
- https://web.dev/learn/pwa/installation (2022-01, updated 2022-02-23)
- https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event

## `beforeinstallprompt` flow (Chromium, Android and desktop)
The steps, copied from web.dev: "1. Listen for the `beforeinstallprompt` event. 2. Save it (you'll need it later). 3. Trigger it from your UI."
- Call `e.preventDefault()` to stop the default mini-infobar. Store the event, then show your own button.
- "You can only call `prompt()` on the deferred event once. If the user dismisses it, you need to wait until the `beforeinstallprompt` event is fired again."
- `userChoice` (or the promise from `prompt()`) resolves to `{ outcome: 'accepted' | 'dismissed' }`.
- "There's no guaranteed time this event is fired, but it usually happens on page load." (MDN)
- The event does **not** fire when the app is already installed (desktop and Android WebAPK only), when it fails the install criteria, or when the device can't install, such as kiosk mode.
- "Not all browsers support this event". It moved to the WICG manifest-incubations spec. MDN now prefers `<install>` and `Navigator.install()`; see [manifest-and-installability.md](manifest-and-installability.md).

## Android outcomes (web.dev)
- **WebAPK:** Chrome with GMS, and Samsung Internet on Samsung devices. Gets a launcher icon and a Settings > Apps entry, can update its icon and metadata, and "Can't be installed twice".
- **Shortcut:** Firefox, Edge, Opera, Brave, and Samsung Internet on non-Samsung devices. Gets a browser-badged icon, has no capabilities that need install, and "Can't update their icons and app metadata."
- The menu item wording varies ("Install" or "Add to Home Screen"). "If you provide instructions to the user, remember that menu items' names vary by language."

## iOS and iPadOS (web.dev + MDN)
- "A browser prompt to install your PWA doesn't exist on iOS and iPadOS." There is no `beforeinstallprompt`. The user adds the app manually: Share → **Add to Home Screen** → edit the name → **Add**.
- web.dev (2022) says only Safari can do this. **MDN (Dec 2026) supersedes that:** on iOS 16.4+, Safari, Chrome, Edge, Firefox and Orion can all add to the Home Screen from the Share menu. WebKit's 16.4 post agrees. Prefer the newer source.
- "On iOS and iPadOS, only the standalone display mode is supported." `minimal-ui` falls back to a browser shortcut and `fullscreen` to standalone.
- "On Apple devices, you can install the same PWA multiple times; each installation will have its own isolated storage". So don't assume shared localStorage between installs.
- Add `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">`. Without any icon, iOS 16.4+ draws a monogram (WebKit).
- Installed iOS apps run in *Web.app*, not Safari. "Expect slight differences between your PWA rendered in Safari and a PWA window."

## Beach Day pattern
| Platform signal | UI |
| --- | --- |
| `<install>` or `navigator.install` exists | Show an "Install Beach Day" button that uses it |
| `beforeinstallprompt` fired | Show the same button; on click, `prompt()` once |
| iOS (no install API) and not standalone | Show a dismissible hint: "Add to Home Screen: tap Share, then Add to Home Screen" |
| Already standalone (`matchMedia('(display-mode: standalone)')` or `navigator.standalone`) | Show nothing |

[`../examples/03-install-ui-decision.ts`](../examples/03-install-ui-decision.ts) tests this table.
