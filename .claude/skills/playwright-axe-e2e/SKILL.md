---
name: playwright-axe-e2e
description: "End-to-end testing for Beach Day with Playwright and @axe-core/playwright: phone emulation, mocked Open-Meteo and console back ends, offline and service-worker checks, manifest assertions, accessibility scans and runs against Netlify Deploy Previews. Use when writing or reviewing e2e or automated accessibility tests."
user-invocable: false
---

# Playwright and axe end-to-end tests

Strategy: `docs/05-testing-accessibility.md` §4–6.

## Setup
- Projects: `devices['iPhone 15']` (WebKit), `devices['Pixel 7']` (Chromium) and desktop Chromium.
- `baseURL` is `netlify dev` locally, or `DEPLOY_PREVIEW_URL` in CI.
- Run with `npx playwright test --trace off` by default. Use `--trace on` only to debug a failure.
- Screenshots that people will see use `deviceScaleFactor: 2`.

## Mocking
- Open-Meteo: `page.route('https://api.open-meteo.com/**', ...)` and the marine host, serving fixtures from `tests/fixtures/openmeteo/`. One `@live` test is kept for the nightly run.
- Console back end: in e2e, the functions run with a preview-only `FAKE_UPSTREAMS=1` flag that swaps in a fake Claude stream and a fake GitHub API. Real secrets never exist in previews.

## Journeys to cover
1. Pick a beach → verdict, reasons, best time and 7-day list render. The beach persists after reload.
2. Offline: load, `context.setOffline(true)`, reload → the shell and last forecast show with "Updated … ago".
3. Manifest: fetch it and assert the required fields and the content type.
4. Service worker: `navigator.serviceWorker.controller` is set after the first load and reload.
5. Errors: Open-Meteo 500 or timeout → readable error with retry. API 429 → "Try again in a minute".
6. Console (D6, Supabase and Google mocked with `page.route`, never real): signed-out → login page; wrong then right password (paste allowed) → role `user` sees "no access" → `super_admin` → agents list (name, model, personality) → streamed reply → proposal card → diff → Approve dialog (focus trap, Escape) → mocked commit success.

## Accessibility scans
```ts
import AxeBuilder from "@axe-core/playwright";
const results = await new AxeBuilder({ page })
  .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  .analyze();
expect(results.violations).toEqual([]);
```
- Scan every view in light and dark mode, including dialogs and menus in their open state.
- Exceptions must be listed with `.exclude()` or `.disableRules()` plus a comment giving the reason and an issue link. Never disable silently.

## Rules
- Use role- and label-based locators (`getByRole`, `getByLabel`). They double as accessibility checks.
- No fixed sleeps: use `expect(...).toBeVisible()` and auto-waiting.
- Never skip or quarantine a failing test to get green. Fix it or escalate through the orchestrator.
