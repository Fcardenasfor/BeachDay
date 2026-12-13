---
name: accessibility-wcag22
description: "WCAG 2.2 AA requirements as applied to Beach Day: contrast, not relying on colour, target size, focus visibility, reflow and zoom, reduced motion, live regions for streamed chat, accessible dialogs and authentication, plus testing with axe and screen readers. Use when designing, building or testing any UI."
user-invocable: false
---

# Accessibility (WCAG 2.2 AA)

Details: `docs/05-testing-accessibility.md` §5.

## New in WCAG 2.2 that matters here
- **2.4.11 Focus Not Obscured (Min, AA):** sticky bars, the install card and toasts must never hide the focused element. Add `scroll-padding` for sticky headers.
- **2.5.7 Dragging Movements (AA):** any swipe or drag (day strip, hourly chart) also has buttons.
- **2.5.8 Target Size (Min, AA):** targets ≥ 24×24 CSS px. We aim for 44×44.
- **3.2.6 Consistent Help (A):** safety and help links sit in the same place on every screen.
- **3.3.7 Redundant Entry (A):** don't ask for the beach or password again needlessly.
- **3.3.8 Accessible Authentication (Min, AA):** the console login allows **paste and password managers** (`autocomplete="current-password"`), with no puzzles.
- 4.1.1 Parsing was removed in 2.2. Valid HTML is still good practice.

## Always
- Contrast: 4.5:1 for text, 3:1 for large text and UI or graphics, in light, dark and glass states.
- The verdict is never colour-only. Always pair it with a text label and an icon with alt text.
- `<html lang="en">`, one `h1` per view, landmarks (`header`, `nav`, `main`, `footer`) and a skip link.
- Real buttons and links. Every input has a visible label, and errors are linked with `aria-describedby`.
- Don't block zoom. Layout reflows at 320 CSS px and 200% text. Use `rem` units.
- Respect `prefers-reduced-motion`, `prefers-color-scheme` and `prefers-contrast`.
- Charts have a text or table equivalent. Units are readable ("miles per hour", not "mph", via visually hidden text or `<abbr>`).
- Focus ring: a visible, high-contrast `:focus-visible` outline (2 px or more) that is never removed.

## Dynamic content
- Forecast refresh: one polite announcement (`aria-live="polite"`), for example "Forecast updated".
- **Streamed chat:** put messages in a `role="log"` container. Don't announce every token. Announce once when a message completes, or in throttled chunks.
- Proposal and approve: `<dialog>` with a clear title ("Approve and deploy 3 file changes?"). Focus moves inside, Escape closes, and focus returns to the trigger. The diff view is navigable by keyboard and screen reader (headings per file, `<ins>`/`<del>` or text labels).
- Toasts that need action (update available) must stay until dismissed and be reachable by keyboard.

## Testing
- Automated: `@axe-core/playwright` with tags `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa` on every view, in light and dark. Zero violations, or list exceptions explicitly.
- Manual before release: VoiceOver (iPhone, installed app), TalkBack (Android), keyboard-only desktop, 200% zoom, 320 px width, colour-blindness emulation. Automated tools catch only part of the issues.
