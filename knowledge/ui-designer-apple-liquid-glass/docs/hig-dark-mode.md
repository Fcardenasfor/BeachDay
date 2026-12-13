# Dark Mode — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/dark-mode.json (retrieved 2026-12-13; HTML page returned title only). Full read, verbatim.
## Key guidance
- "Ensure that your app looks good in both appearance modes."
- "Avoid offering an app-specific appearance setting." Respect the system choice, including Auto.
- "Test your content to make sure that it remains comfortably legible in both appearance modes." Test with Increase Contrast and Reduce Transparency, on and off, since "dark text is less legible when it's on a dark background."
- Contrast: "At a minimum, make sure the contrast ratio between colors is no lower than 4.5:1. For custom foreground and background colors, strive for a contrast ratio of 7:1, especially in small text."
- "Soften the color of white backgrounds." Darken content images with white backgrounds so they don't glow.
- "Embrace colors that adapt to the current appearance." Custom colors need "the bright and dim variants." "Avoid using hard-coded color values or colors that don't adapt."
- "Design separate interface icons for the light and dark appearances if necessary." Example: add a border to a dark icon on a dark background.
- "In rare cases, consider using only a dark appearance," for example immersive media viewing.
- Base and elevated (iOS): the system "uses two sets of background colors — called base and elevated." Base is "dimmer, making background interfaces appear to recede"; elevated is "brighter, making foreground interfaces appear to advance."
- "Prefer the system background colors." Custom backgrounds "can make it harder for people to perceive these system-provided visual distinctions."
- Text: "Use the system-provided label colors for labels." The system "uses vibrancy and increased contrast to maintain the legibility of text on darker backgrounds."
## Notes for Beach Day (our translation, not Apple guidance)
- Define base and elevated surface tokens plus primary and secondary label tokens as CSS custom properties, switched by `prefers-color-scheme`. Give the user only the system choice, with no in-app dark toggle.
- Check every verdict colour and body text on both base and elevated surfaces at 4.5:1 or higher, and recheck under forced increased contrast.
- Glass over a dark base will look darker. Verify dark text on glass, or use a light label tint in dark mode.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
