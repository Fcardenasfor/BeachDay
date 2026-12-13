# Layout — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/layout.json (JSON read because the HTML page returned only its title; page: https://developer.apple.com/design/human-interface-guidelines/layout) (retrieved 2026-12-13)
## Key guidance
- Hierarchy: "Order content by relative importance." Place the most important items "near the top and leading side."
- "Align elements to make them easier to scan, and use indentation to convey hierarchy."
- "Group related items to clearly express related information or functions."
- "Use progressive disclosure to make layouts cleaner and easier to interact with."
- Adaptability: apps must adapt to display size, orientation, window size, multitasking, and text-size changes. Use SwiftUI or Auto Layout.
- "Determine layout based on size classes, not device type or orientation." Each dimension is compact or regular.
- "Keep functionality the same as size classes change." You may change how much is visible, for example switching a tab bar to a sidebar when there is more space.
- "Be prepared for text-size changes." Horizontally adjacent views may need to stack vertically, and rows may need to grow.
- Safe area: "Respecting the safe area is essential" so system UI and hardware such as the Dynamic Island do not obstruct content and controls.
- Respect "system-defined safe areas, margins, and guides (where available)." Layout guides apply standard margins and limit text width for readability.
- "Preview your app on multiple devices, using different size classes, localizations, and text sizes."
- Platform section: "No additional considerations for iOS or iPadOS."
- Not on this page: a specific iPhone margin in points. The numeric margins on the page are for tvOS (60 pt top and bottom, 80 pt sides) and for tvOS/visionOS grids.
## Notes for Beach Day (our translation, not Apple guidance)
- Lay out by size class and respect the safe area around the Dynamic Island rather than hard-coding iPhone dimensions. Check that beach names and conditions stack rather than clip at large text sizes.
- Verdict first: it is the most important item, so place it at the top and leading side of the screen.
- Keep the same features at every width. If the web app goes wide, a sidebar can show more, but nothing should disappear.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
