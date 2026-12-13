# Materials — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/materials.json (retrieved 2026-12-13; HTML page /design/human-interface-guidelines/materials returned title only)
## Key guidance
- Two material types: Liquid Glass and standard materials. Liquid Glass "forms a distinct functional layer for controls and navigation elements — like tab bars and sidebars — that floats above the content layer."
- "Don't use Liquid Glass in the content layer." Exception: transient controls such as sliders and toggles take a Liquid Glass look when activated.
- "Use Liquid Glass effects sparingly." "Limit these effects to the most important functional elements in your app."
- "Only use clear Liquid Glass for components that appear over visually rich backgrounds."
- Regular variant: "blurs and adjusts the luminosity of background content to maintain legibility of text and other foreground elements." Use it "when background content might create legibility issues, or when components have a significant amount of text, such as alerts, sidebars, or popovers." Most system components use it.
- Clear variant: "highly translucent"; for components over "media backgrounds — such as photos and videos."
- Dimming for clear glass: "If the underlying content is bright, consider adding a dark dimming layer of 35% opacity." No dimming needed if the background is "sufficiently dark."
- Glass appearance can change with "accessibility settings that reduce transparency or increase contrast."
- Standard materials are for "the content layer," for example "app backgrounds." Choose them "based on semantic meaning and recommended usage," not on the color they impart.
- "Help ensure legibility by using vibrant colors on top of materials." Thicker materials give better contrast for fine text; thinner ones keep background context visible.
- SwiftUI Material weights: regular "somewhat translucent"; thick "more opaque than translucent"; thin "more translucent than opaque"; ultraThin "mostly translucent."
- Scroll edge effects "further enhance legibility by blurring and reducing the opacity of background content."
- No numeric legibility threshold is given on this page. Contrast figures are on the Dark Mode and Accessibility pages.
## Notes for Beach Day (our translation, not Apple guidance)
- Limit glass to navigation and controls (header, filter/tab bar, verdict sheet chrome). Keep forecast and beach content on solid or standard-material surfaces.
- Web translation (my derivation): `backdrop-filter: blur() saturate()` on control surfaces only, with a solid `background` fallback in `@supports not (backdrop-filter: blur(1px))` and under `@media (prefers-reduced-transparency: reduce)`.
- Over bright hero photos, put a 35%-opacity dark scrim behind clear glass, as the page suggests.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
