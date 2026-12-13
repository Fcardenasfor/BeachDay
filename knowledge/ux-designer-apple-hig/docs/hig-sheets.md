# Sheets — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/sheets.json (JSON read because the HTML page returned only its title; page: https://developer.apple.com/design/human-interface-guidelines/sheets) (retrieved 2026-12-13)
## Key guidance
- "A sheet helps people perform a scoped task that's closely related to their current context." Use one for "requesting specific information from people or presenting a simple task that they can complete before returning to the parent view."
- Buttons: "The Cancel (or Close) button dismisses a sheet without saving any changes." "The Done button dismisses a sheet after completing a task or explicitly saving changes." "The Back button... isn't intended to dismiss a sheet."
- "Provide an alternative to the Done button." Pair Done with Cancel, or with Back in a multi-step flow.
- "Avoid showing all three buttons — Cancel, Done, and Back — together."
- iOS, iPadOS: "the Cancel button belongs on the leading edge of the top toolbar. When present, the Done button belongs on the trailing edge."
- Multi-step: on the first step Done is inactive; on the final step Done becomes active.
- "Display only one sheet at a time from the main interface."
- "For complex or prolonged user flows, consider alternatives to sheets." iOS offers a full-screen modal style for multistep tasks.
- Detents: "large" is full height and "medium" is "about half." For iPhone, "consider supporting the medium detent" for progressive disclosure.
- Grabber: "Include a grabber in a resizable sheet."
- "Support swiping to dismiss a sheet." If there are unsaved changes, "use an action sheet to let them confirm their action."
- Sheets vs alerts: the sheets page does not have a dedicated iOS section on this. Its watchOS guidance says "Use a sheet only when your modal task requires a custom title or custom content presentation." It also says "consider using an alert or action sheet" for important information or a set of choices. The alerts page says to "Use an action sheet — not an alert — to offer choices related to an intentional action." An alert confirms or cancels a consequential action but "doesn't provide additional choices."
- Page updated 2026-03-24 for button placement.
## Notes for Beach Day (our translation, not Apple guidance)
- Beach picker: use a sheet, since it requests a specific choice. Cancel goes top-leading and Done top-trailing (inactive until a beach is chosen). Consider the medium detent for quick picks.
- Approve-and-deploy confirmation: use an alert, not a sheet, because the page treats confirmation of a consequential action as an alert.
- Swiping a picker sheet away with unsaved selections should trigger a confirm step.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
