# Color — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/color.json (retrieved 2026-12-13; HTML page returned title only). Partial read: the first ~40k of ~182k characters were verbatim. The rest was a model summary and was not read in full. Its exact RGB values are excluded here.
## Key guidance
- "Make sure all your app's colors work well in light, dark, and increased contrast contexts."
- Custom colors: "supply light and dark variants, and an increased contrast option for each variant that provides a significantly higher amount of visual differentiation."
- "Even if your app ships in a single appearance mode, provide both light and dark colors to support Liquid Glass adaptivity in these contexts."
- "Avoid hard-coding system color values in your app." Use APIs to apply system colors.
- Dynamic system colors are "semantically defined by its purpose, rather than its appearance or color values." "Avoid redefining the semantic meanings of dynamic system colors."
- "Avoid using the same color to mean different things."
- "Avoid relying solely on color to differentiate between objects, indicate interactivity, or communicate essential information." Use "text labels or glyph shapes" instead.
- "insufficient contrast can cause icons and text to blend with the background."
- Liquid Glass color: "By default, Liquid Glass has no inherent color, and instead takes on colors from the content directly behind it."
- "Apply color sparingly to the Liquid Glass material, and to symbols or text on the material." Reserve it for "status indicators or primary actions." "Refrain from adding color to the background of multiple controls."
- "Avoid using similar colors in control labels if your app has a colorful background." Prefer monochrome toolbars and tab bars over colorful backgrounds.
- Keep the resting state legible: "its default or resting state ... maintains clear legibility."
- No numeric contrast ratios appear in the text I read. See Dark Mode (4.5:1, 7:1) and Accessibility (4.5:1, 3:1).
## Notes for Beach Day (our translation, not Apple guidance)
- Verdict colours need a text label and a glyph shape too (e.g. "Go / Caution / No-go" plus an icon), per "more than color alone."
- Use colour on the single primary action or status indicator only. Keep glass controls neutral.
- Define each verdict colour as a CSS custom property with light, dark, and increased-contrast values (`prefers-contrast: more`), per the page's "supply light and dark variants" rule. Don't hard-code hex values across components.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
