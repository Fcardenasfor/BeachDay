# Onboarding — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/onboarding.json (JSON read because the HTML page returned only its title; page: https://developer.apple.com/design/human-interface-guidelines/onboarding) (retrieved 2026-12-13)
## Key guidance
- "Ideally, people can understand your app or game simply by experiencing it, but if onboarding is necessary, design a flow that's fast, fun, and optional."
- Onboarding happens after launch is complete, not as part of the launch experience.
- "Teach through interactivity." Let people safely try an action.
- "Consider providing a collection of context-specific tips instead of a single onboarding flow." Show instructions near the area they describe (the page links to TipKit).
- A required flow should be "brief, enjoyable" and "doesn't require people to memorize a lot of information."
- Optional tutorial: if people skip it, "don't present it again on subsequent launches," but make it easy to find later, such as in help or settings.
- "Keep onboarding content focused on the experience you provide."
- "Briefly display a splash screen if necessary."
- "Avoid displaying licensing details within your onboarding flow."
- "Postpone nonessential setup flows or customization steps." Provide "reasonable default settings."
- Permissions: "consider integrating the permission request into your onboarding flow." Otherwise, "present a permission request when people first access the specific function that relies on private data or resources."
- "Prefer letting people experience your app or game before prompting them for ratings or purchases."
- Platform section: "No additional considerations for iOS, iPadOS, macOS, tvOS, visionOS, or watchOS."
## Notes for Beach Day (our translation, not Apple guidance)
- First run: let people reach the beach list or a verdict quickly, with sensible defaults and no mandatory setup.
- Ask for location (for nearby beaches) at the moment that feature is first used, with a reason. Onboarding is the alternative only when the app needs it to function.
- Use one or two short tips near the relevant control (for example, the approve button) instead of a long tour.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
