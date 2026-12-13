# Toolbars (navigation bars) — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/toolbars.json (JSON read. The navigation-bars JSON returned HTTP 404. The navigation-bars HTML slug returned the page titled "Toolbars"; page: https://developer.apple.com/design/human-interface-guidelines/navigation-bars) (retrieved 2026-12-13)
## Key guidance
- "A toolbar consists of one or more sets of controls arranged horizontally along the top or bottom edge of the view, grouped into logical sections."
- Content: the title of the current view, navigation controls (such as back and search fields), and actions (buttons and menus).
- "In contrast to a toolbar, a tab bar is specifically for navigating between areas of an app."
- "Choose items deliberately to avoid overcrowding." "Add a More menu to contain additional actions." iOS: "Prioritize only the most important items for inclusion in the main toolbar area."
- Back and Close: "Use the standard Back and Close buttons." Do not use a text label that says "Back" or "Close."
- Titles: "Provide a useful title for each window." "keep the title under 15 characters long." "Don't title windows with your app name."
- iOS: "Use a large title to help people stay oriented as they navigate and scroll."
- Key action: "Use the .prominent style for key actions such as Done or Submit." "Only specify one primary action, and put it on the trailing side of the toolbar."
- Icons: "Prefer simple, recognizable symbols for items instead of text," except for actions like "edit."
- Groups: "Minimize the number of groups." "In general, aim for a maximum of three."
- "Keep actions with text labels separate." Put fixed space between adjacent text-labeled buttons.
- "Group navigation controls and critical actions like Done, Close, or Save in dedicated, familiar, and visually distinct sections."
- Not on this page: a specific toolbar item count for iPhone.
## Notes for Beach Day (our translation, not Apple guidance)
- On a beach detail screen, use the standard Back symbol (not the word "Back") at the leading edge. Put the single prominent action (for example, Deploy) on the trailing side.
- Keep the title under 15 characters and do not use the app name as the title.
- Put secondary actions in a More menu, and keep at most three groups of controls.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
