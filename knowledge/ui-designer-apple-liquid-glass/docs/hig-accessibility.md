# Accessibility (vision, contrast, Reduce Motion) — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json (retrieved 2026-12-13; HTML page returned title only). Partial read: verbatim covers the Vision, Hearing, Mobility, Speech, and Cognitive sections. The rest of the ~85k characters was summarised and not read.
## Key guidance
- Larger text: "Ideally, give people the option to enlarge text by at least 200 percent (or 140 percent in watchOS apps)."
- Contrast table (the page says it uses "WCAG Level AA" values as guidance):
  - "Up to 17 pts", all weights: "4.5:1"
  - "18 pts", all weights: "3:1"
  - "All", bold: "3:1"
- "Strive to meet color contrast minimum standards." The page names WCAG and APCA as standards.
- "If your app doesn't provide this minimum contrast by default, ensure it at least provides a higher contrast color scheme when the system setting Increase Contrast is turned on." "make sure to check the minimum contrast in both light and dark appearances."
- "Prefer system-defined colors." Their accessible variants adapt to Increase Contrast and to light/dark.
- "Convey information with more than color alone." Offer "distinct shapes or icons, in addition to color."
- Reduce Motion: "reducing automatic and repetitive animations, including zooming, scaling, and peripheral motion." Practices are listed in motion.md.
- Reduce Transparency: NOT FOUND as a rule on this page. Only indirect mentions exist, on the Materials and Dark Mode pages.
- Touch targets (iOS/iPadOS): default "44x44 pt", minimum "28x28 pt." Spacing: "about 12 points of padding around elements that include a bezel. For elements without a bezel, about 24 points."
- "Offer alternatives to gestures." "Minimize use of time-boxed interface elements." Auto-dismissing views "can be problematic" for some users.
- "Augment audio cues with visual cues."
## Notes for Beach Day (our translation, not Apple guidance)
- Body text needs 4.5:1 or better. Use 3:1 only for text 18 pt or larger, or bold. Check glass surfaces against the worst-case background behind them.
- Support 200% text enlargement with rem units and no clipped fixed-height boxes.
- Make verdict controls at least 44×44 CSS px (my mapping of the 44 pt default) and keep about 12–24 px spacing. Avoid auto-dismissing toasts for verdicts.
- Pair every verdict colour with a label or shape.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
