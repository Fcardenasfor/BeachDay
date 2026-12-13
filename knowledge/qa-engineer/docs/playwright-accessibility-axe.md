# Playwright accessibility testing with axe

Source: https://playwright.dev/docs/accessibility-testing (retrieved 2026-12-13 from the official microsoft/playwright repo, docs/src/accessibility-testing-js.md).

- Uses `@axe-core/playwright`. axe can catch "poor color contrast", "UI controls and form elements without labels" and "Interactive elements with duplicate IDs".
- **Disclaimer (copied):** "Automated accessibility tests can detect some common accessibility problems such as missing or invalid properties. But many accessibility problems can only be discovered through manual testing." Keep the manual VoiceOver and TalkBack checklist (docs/05).
- Basic scan: `const results = await new AxeBuilder({ page }).analyze(); expect(results.violations).toEqual([]);`
- "`AxeBuilder.analyze()` will scan the page *in its current state* when you call it." To scan revealed UI (an open dialog or sheet), interact first, then scan again.
- `.include(selector)` limits the scan to part of the page. `.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])` restricts it to WCAG-tagged rules. Beach Day adds `'wcag22aa'`.
- `.exclude(selector)`: "will exclude the specified elements *and all of their descendants*" and "will prevent *all* rules from running against the specified elements". Use `.disableRules([...])` for a known, ticketed issue instead of excluding whole components.
- The page suggests a fixture that sets shared `withTags` and `exclude` for every test.

## Beach Day rules
- Scan every screen state: loaded, loading, offline/stale, error, dialog open. Use light and dark (`colorScheme`), and `contrast: 'more'`.
- A known issue can only be suppressed with `disableRules` plus a comment linking the ticket, and a reviewer signs off. Never weaken a test to get green (CLAUDE.md).
