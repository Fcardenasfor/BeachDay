# ARIA live regions: forecast status and the streamed chat

Source: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions (retrieved 2026-12-13 from mdn/content).

## Key facts (copied)
- "Simple content changes which are not interactive should be marked as live regions. A live region is explicitly denoted using the `aria-live` attribute."
- "Normally, only `aria-live="polite"` is used. ... The screen reader will speak changes whenever the user is idle."
- "`aria-live="assertive"` should only be used for time-sensitive/critical notifications ... it can be extremely annoying".
- "**Establish the live region before updating its content.** Start with an empty live region, then allow time for it to be exposed to assistive technologies before updating its content."
- `aria-atomic` (default `false`) controls whether the whole region is read. `aria-relevant` defaults to `additions text`.

| Role | Meaning | MDN compatibility note |
| --- | --- | --- |
| `log` | "Chat, error, game or other type of log" | add a redundant `aria-live="polite"` |
| `status` | "provides an updated status of some kind" | add a redundant `aria-live="polite"` |
| `alert` | error or warning | adding both `aria-live` and `role="alert"` "causes double speaking issues in VoiceOver on iOS" |

## Beach Day patterns
- **Forecast card:** `<p role="status" aria-live="polite">`. Announce "South Beach: Good. Best time 1 to 4 pm." once per load, not for every number.
- **Agent Console chat:** `<div role="log" aria-live="polite" aria-relevant="additions">`. While streaming, write tokens into a **visually rendered but `aria-hidden` buffer**, then append the finished paragraph to the log, so screen readers hear whole sentences instead of a token stream. Set `aria-busy="true"` on the message while it streams.
- **Errors:** `role="alert"` with no extra `aria-live`.
