# Loading — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/loading.json (JSON read because the HTML page returned only its title; page: https://developer.apple.com/design/human-interface-guidelines/loading) (retrieved 2026-12-13)
## Key guidance
- "The best content-loading experience finishes before people become aware of it." (page abstract)
- "Show something as soon as possible." Show placeholder text, graphics, or animations, and replace them as content arrives. Waiting on a blank screen can look like a problem with the app.
- "Let people do other things in your app or game while they wait for content to load."
- "If loading takes an unavoidably long time, give people something interesting to view while they wait."
- "Gauge the remaining loading time as accurately as possible."
- Progress: "Clearly communicate that content is loading and how long it might take to complete." Ideally content displays instantly. Use progress indicators "for situations where loading takes more than a moment or two."
- Determinate indicator "when you know how long loading will take"; indeterminate "when you don't."
- Large downloads: the page recommends loading large assets in the background where possible.
- Platform section: "No additional considerations for iOS, iPadOS, macOS, tvOS, or visionOS."
- Not on this page: specific timing thresholds in seconds.
## Notes for Beach Day (our translation, not Apple guidance)
- Show the last known verdict and beach placeholders immediately while current conditions load.
- Use a determinate progress indicator for a deploy when steps or percent are known, and an indeterminate one when they are not.
- Offline: show cached data with a non-intrusive label (the Alerts page says to do this at startup) so the state is visible, not blank.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
