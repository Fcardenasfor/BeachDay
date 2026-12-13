# App icons — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/app-icons.json (retrieved 2026-12-13; HTML page returned title only). Partial read: verbatim covers layers, formats, shape, design, appearances, and tvOS/visionOS. The last ~8k characters were a summary with no new rules. Apple platforms only. Web/PWA icons are not covered.
## Key guidance
- Layers (iOS, iPadOS, macOS, watchOS): "a background layer and one or more foreground layers that coalesce to create dimensionality. These icons take on Liquid Glass attributes like specular highlights, refraction, and translucency."
- Format: "Provide your icon in the Icon Composer format for more flexibility and control." A bitmap gets auto-segmented into two layers.
- "Produce appropriately shaped, unmasked layers." Provide square layers; the system masks the corners. "Providing layers with pre-defined masking negatively impacts specular highlight effects."
- "Keep primary content centered to avoid truncation when the system adjusts corners or applies masking."
- Layout sizes (table): iOS/iPadOS/macOS square "1024x1024 px"; tvOS "800x480 px"; visionOS "1024x1024 px"; watchOS "1088x1088 px."
- Colour spaces: sRGB, Gray Gamma 2.2, Display P3 (P3 on iOS, iPadOS, macOS, tvOS, and watchOS only).
- "Embrace simplicity in your icon design." Prefer "a simple background, such as a solid color or gradient."
- Text: "Include text only when it's essential to your experience or brand." Text "doesn't support accessibility or localization."
- Photos: "Prefer illustrations to photos and avoid replicating UI components." Avoid "extremely thin line weights and sharp corners."
- "avoid soft and feathered edges on foreground layer shapes."
- "Let the system handle blurring and other visual effects." Don't bake in highlights, bevels, or glows.
- Appearances (iOS, iPadOS, macOS): default, dark, clear, tinted. "Keep your icon's features consistent across appearances."
- Vector preferred. Use PNG for "mesh gradients and raster artwork."
## Notes for Beach Day (our translation, not Apple guidance)
- Icon: one simple shape on a solid colour background. No text, no photos, no UI screenshots, per the page.
- The page's sizes apply to Apple layers. For a PWA manifest icon, use the same simplicity rules (my derivation). Export from a 1024 px square master, which is the page's Apple size. The page gives no manifest sizes.
- Keep the same core shape across any tinted or dark icon variant.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
