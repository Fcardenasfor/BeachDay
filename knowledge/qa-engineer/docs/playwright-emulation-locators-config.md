# Playwright emulation, locators, assertions and config

Sources (retrieved 2026-12-13 from microsoft/playwright docs/src):
- https://playwright.dev/docs/emulation
- https://playwright.dev/docs/locators
- https://playwright.dev/docs/test-assertions
- https://playwright.dev/docs/test-configuration

## Emulation
- Devices: `...devices['iPhone 13']`, `...devices['Pixel 7']`, `...devices['Desktop Chrome']`. These set "userAgent", "screenSize", "viewport" and "hasTouch".
- `locale` and `timezoneId` can be set globally and overridden per test. Beach Day uses `timezoneId: 'America/New_York'`, so "Best time 1 pm" checks are stable on any CI machine.
- `colorScheme: 'light' | 'dark' | 'no-preference'`.
- Copied: "The `"reducedMotion"`, `"forcedColors"` and `"contrast"` options emulate the `prefers-reduced-motion`, `forced-colors` and `prefers-contrast` media features". Values are `'reduce'`, `'active'` and `'more'`. `page.emulateMedia()` changes them for one page.
- `offline: true` emulates no network.

## Locators
- "To make tests resilient, we recommend prioritizing user-facing attributes and explicit contracts such as `page.getByRole()`."
- Order of preference: `getByRole`, `getByLabel`, `getByText`, `getByPlaceholder`, `getByAltText`, `getByTitle`, then `getByTestId`. Avoid CSS and XPath.

## Assertions
- Auto-retrying: `await expect(locator).toHaveText('Submitted')`. Playwright keeps re-checking "until the condition is met or until the timeout is reached". "By default, the timeout for assertions is set to 5 seconds."
- Always `await` retrying assertions. Never `waitForTimeout` to "fix" flakiness.

## Config essentials (copied names)
`fullyParallel: true`, `retries: process.env.CI ? 2 : 0`, `use: { baseURL, trace: 'on-first-retry' }`, `projects: [...]`, `webServer: { command, url, reuseExistingServer: !process.env.CI }`.

**Beach Day CI rule:** run with `--trace off` unless debugging a failure (CLAUDE.md). Retries on CI hide nothing: a test that only passes on retry is a flaky bug and gets a ticket.
