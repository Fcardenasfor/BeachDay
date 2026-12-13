# Typography — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/typography.json (retrieved 2026-12-13; HTML page returned title only). Partial read: the verbatim text covers legibility, weights, hierarchy, Dynamic Type prose, and the start of the size tables. The remaining ~140k characters were not read (the tracking tables are cut off). Size values beyond the xSmall table come from the model summary.
## Key guidance
- Default/minimum sizes table (verbatim): iOS/iPadOS default "17 pt", minimum "11 pt"; macOS "13 pt" / "10 pt"; tvOS "29 pt" / "23 pt"; visionOS "17 pt" / "12 pt"; watchOS "16 pt" / "12 pt".
- "Follow the recommended default and minimum text sizes for each platform — for both custom and system fonts."
- "If you use a custom font with a thin weight, aim for larger than the recommended sizes to increase legibility."
- "In general, avoid light font weights." Prefer "Regular, Medium, Semibold, or Bold"; avoid "Ultralight, Thin, and Light."
- "Adjust font weight, size, and color as needed to emphasize important information and help people visualize hierarchy."
- "Minimize the number of typefaces you use."
- "Consider using the built-in text styles" for Dynamic Type support.
- Dynamic Type: "Make sure your app's layout adapts to all font sizes." "Keep text truncation to a minimum as font size increases." Reduce columns at large sizes. Keep "a consistent information hierarchy regardless of the current font size."
- "Increase the size of meaningful interface icons as font size increases."
- Leading: "If you need to display three or more lines of text, avoid tight leading even in areas where height is limited."
- Dynamic Type is not on macOS: "macOS doesn't support Dynamic Type."
- Do not embed system fonts: "don't embed system fonts in your app or game." Use system font constants instead.
- No contrast numbers on this page. See Accessibility.
## Notes for Beach Day (our translation, not Apple guidance)
- Use a 17 px body baseline (the iOS default, my mapping) and never go below 11 px for any text. Use rem units so browser text-size settings scale the layout.
- Use weights 400, 500, or 600 for body, labels, and verdict text. Avoid 100–300 weights.
- Web has no Dynamic Type API. Support up to 200% enlargement (see Accessibility) instead, and never clip text in fixed-height containers.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
