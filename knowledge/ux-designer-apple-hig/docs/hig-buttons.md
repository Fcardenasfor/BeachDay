# Buttons — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/buttons.json (JSON read because the HTML page returned only its title; page: https://developer.apple.com/design/human-interface-guidelines/buttons) (retrieved 2026-12-13)
## Key guidance
- Size and hit region: "As a general rule, a button needs a hit region of at least 44x44 pt — in visionOS, 60x60 pt — to ensure that people can select it easily."
- "Make buttons easy for people to use." "Always include a press state for a custom button."
- Style: "In general, use a button that has a prominent visual style for the most likely action in a view." "Keep the number of prominent buttons to one or two per view."
- "Use style — not size — to visually distinguish the preferred choice among multiple options."
- Content: "Ensure that each button clearly communicates its purpose." Text is preferred when "a short label communicates more clearly than an icon." Consider starting the label with a verb, such as "Add to Cart."
- Roles: Normal ("No specific meaning."), Primary ("The button is the default button"), Cancel ("cancels the current action"), Destructive ("can result in data destruction").
- "Assign the primary role to the button people are most likely to choose." It lets a sheet, editable view, or alert close on Return.
- "Don't assign the primary role to a button that performs a destructive action, even if that action is the most likely choice."
- iOS, iPadOS: "Configure a button to display an activity indicator when you need to provide feedback about an action that doesn't instantly complete." Example: "Checkout" can change to "Checking out…" next to the indicator.
- "Use the same height for vertical stacks of one- and two-line text buttons."
- Not on this page: an iOS-specific button size table. The 44x44 pt rule is the figure given.
## Notes for Beach Day (our translation, not Apple guidance)
- Give pick and approve controls hit regions of "at least 44x44 pt."
- Keep one prominent button per view (for example, Deploy). Make Cancel a non-prominent button. Do not make a destructive action such as Stop or Rollback the primary button.
- While a deploy runs, show an activity indicator inside the button with a label such as "Deploying…" so the state stays clear without a blank screen.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
