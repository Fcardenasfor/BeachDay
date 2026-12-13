# Web app manifest and installability (MDN)

Sources (retrieved 2026-12-13):
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable (page last modified 10 Dec 2026)

## The manifest
- "A web application manifest contains a single JSON object where the top-level keys are called *members*." "All members are optional in the specification, but some applications require some members to be present."
- Link it from **every page**: `<link rel="manifest" href="/manifest.webmanifest">`. "If the PWA has more than one page, every page must reference the manifest in this way."
- Serve it with `Content-Type: application/manifest+json`; the `.webmanifest` extension is the registered one. That header is set in `public/_headers`, which netlify-engineer owns.
- "The `dir`, `lang`, and `iarc_rating_id` members are not implemented."

## Required members for Chromium install (copied list)
Chromium-based browsers (Chrome, Samsung Internet, Edge) require:
- `name` or `short_name`
- `icons` "must contain a 192px and a 512px icon"
- `start_url`
- `display` and/or `display_override`
- `prefer_related_applications` "must be `false` or not present"

"Though not required, it is recommended that app manifests specify an `id` field." iOS 16.4+ also uses `id`; see [ios-home-screen-web-apps.md](ios-home-screen-web-apps.md).

## Secure origin
"For a PWA to be installable it must be served using the `https` protocol, or from a local development environment using `localhost` or `127.0.0.1`." `file://` doesn't count.

## In-app install UI: the current MDN guidance
MDN now lists three mechanisms:
1. The **`<install>` element**: "a declarative mechanism to create your own PWA install buttons ... requiring no JavaScript for basic installation".
2. **`Navigator.install()`**: programmatic, works like the element.
3. **`beforeinstallprompt`**: MDN's event page says "You are advised to use the `<install>` element or `Navigator.install()` method ... The `beforeinstallprompt` event should only be used as a fallback for non-supporting browsers."

**Beach Day rule:** feature-detect in that order. Keep the install button hidden by default, because "not all browsers will support installation".

## Install support by platform (copied from MDN, Dec 2026)
- **Android:** "The only browsers that install PWAs as WebAPKs are Chrome on devices with Google Mobile Services (GMS), and Samsung Internet on Samsung devices." Others add "a browser-badged homescreen shortcut that opens the site in the browser."
- **iOS:** "On iOS 16.3 and earlier, PWAs can only be installed with Safari." "On iOS 16.4 and later, PWAs can be installed from the Share menu in Safari, Chrome, Edge, Firefox, and Orion."
- **Desktop:** Chromium installs from a manifest. Safari 17+ has *File > Add to Dock*. "Firefox does not support installing PWAs using a manifest file."
- **Richer install UI on Android:** if you provide `description` and `screenshots`, then "on Android only" the prompt shows them.

## Display modes
`"standalone"` makes the app look like a platform app with no browser UI. If a mode isn't supported, `display` falls back in a fixed sequence; `display_override` can change the sequence. On iOS only `standalone` is supported (web.dev, see the next note).
