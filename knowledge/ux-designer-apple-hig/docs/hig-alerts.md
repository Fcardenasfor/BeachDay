# Alerts — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/alerts.json (JSON read because the HTML page returned only its title; page: https://developer.apple.com/design/human-interface-guidelines/alerts) (retrieved 2026-12-13)
## Key guidance
- "An alert gives people critical information they need right away." "Use alerts sparingly."
- "Avoid using an alert merely to provide information." Prefer a non-alert way to show information in context.
- "Avoid displaying alerts for common, undoable actions, even when they're destructive." Use alerts for uncommon destructive actions that cannot be undone.
- "Avoid showing an alert when your app starts." For problems at startup, show cached or placeholder data and "a nonintrusive label."
- Content: "In all platforms, alerts display a title, optional informative text, and up to three buttons."
- Title: "Write a title that clearly and succinctly describes the situation." Avoid "Error" titles and titles that wrap to more than two lines.
- "Include informative text only if it adds value." Keep it short, in complete sentences.
- "Avoid explaining alert buttons" when the text and titles are clear.
- Button titles: "Create succinct, logical button titles." Aim for one or two words that describe the result. "Always use 'Cancel' to title a button that cancels the alert's action." "OK" only in informational alerts; avoid "Yes" and "No."
- "Avoid using OK as the default button title unless the alert is purely informational." Specific examples: "Erase," "Convert," "Clear," "Delete."
- Placement: "Cancel buttons are typically on the leading side of a row or at the bottom of a stack." The default button goes "on the trailing side of a row or at the top of a stack."
- Destructive style: "Use the destructive style to identify a button that performs a destructive action people didn't deliberately choose." Do not apply it to a deliberate choice such as Empty Trash.
- "If there's a destructive action, include a Cancel button." "you don't want to make a Cancel button the default button."
- Single-button alerts that are also the default use "Done," not "Cancel."
- Keyboard cancel: Escape or Command-Period on an attached keyboard (iOS, iPadOS, macOS, visionOS).
- iOS, iPadOS: "Use an action sheet — not an alert — to offer choices related to an intentional action." "When possible, avoid displaying an alert that scrolls."
## Notes for Beach Day (our translation, not Apple guidance)
- Reserve the approve-and-deploy confirmation alert for the irreversible step. Give it a specific title, a verb-based confirm button, and a Cancel button on the leading side.
- Do not alert when the app opens offline. Show the last known beach data with a nonintrusive label.
- Do not use an alert for undoable actions such as removing a saved beach. Use an action sheet when there are several choices.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
