# Maskable icons (web.dev)

Source: https://web.dev/articles/maskable-icon (web.dev blog, 2019-12-19, updated 2021-05-19; retrieved 2026-12-13 from the GoogleChrome/web.dev repo).

- Android adaptive icons crop icons to device-specific shapes. "Transparent PWA icons appear inside white circles on Android."
- A maskable icon is "an opaque image with some padding that the browser can crop to the required shape and size."
- **Safe zone (copied):** "The important parts of your icon, such as your logo, should be within a circular area in the center of the icon with a radius equal to 40% of the icon width. The outer 10% edge may be cropped." So in a 512 px icon, keep the logo inside a circle of radius 204.8 px around the centre.
- Check it with Chrome DevTools: Application → Icons → "Show only the minimum safe area for maskable icons". Or use https://maskable.app/.
- In the manifest, declare it with `"purpose": "maskable"`. Keep a separate `"any"` icon, since a padded maskable icon looks small where masks aren't applied.

## Beach Day icon set
| File | Size | purpose |
| --- | --- | --- |
| `icons/icon-192.png` | 192×192 | any |
| `icons/icon-512.png` | 512×512 | any |
| `icons/maskable-512.png` | 512×512, opaque background, logo inside the 40% radius | maskable |
| `icons/apple-touch-icon.png` | 180×180, opaque | (HTML link, iOS) |
