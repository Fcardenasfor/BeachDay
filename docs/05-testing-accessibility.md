# 05 — Testing and accessibility

Researched 2026-12-13. Sources: W3C "What's New in WCAG 2.2", Playwright's accessibility-testing guide, Chrome's note on Lighthouse PWA audits, plus the platform docs cited in the other files.

---

## 1. Test strategy at a glance

| Layer | Tool | What it covers | Runs |
| --- | --- | --- | --- |
| Unit | Vitest | `src/scoring` (gates, sub-scores, verdicts, best window), unit conversions, Open-Meteo parsing, path allow-list, cookie signing, model mapping | every commit |
| Contract | Vitest + zod | Recorded Open-Meteo responses match our schemas; a **nightly** live smoke test detects API changes | commit (fixtures) / nightly (live) |
| Function | Vitest, calling handlers with `new Request(...)`; `fetch` mocked (msw or a stub) for Claude and GitHub | auth, rate-limit/budget logic, chat SSE framing, propose/approve, conflict handling | every commit |
| End-to-end | Playwright (mobile emulation) against `netlify dev` locally and against each **Deploy Preview** URL in CI | user journeys, offline, install metadata, console flows with a fake Claude backend | every PR |
| Accessibility | `@axe-core/playwright` inside the e2e suite + manual checks | WCAG 2.2 A/AA | every PR + before release |
| Real devices | Manual checklist | iOS Add to Home Screen, Android install, VoiceOver/TalkBack | before release |

Rules for the agent team:
- No test may call the real Claude API or write to the real GitHub repo. Use recorded fixtures and stubs; the Approve flow is tested against a mocked GitHub API (and, once, manually against a throwaway branch).
- Never skip or delete a failing test to get green.

---

## 2. Unit tests for scoring (most important)

The scoring module is pure, so tests are fast and exhaustive. Cover:

- **Gates:** thunderstorm codes 95/96/97/99 in ≥ 2 window hours → "No"; gusts ≥ 32 mph → unusable hour; feels-like ≥ 105 °F → capped at Fair; waves ≥ 6 ft → capped at Fair.
- **Boundaries** of every band (e.g. wind exactly 12 / 13 / 24 / 25 mph; precipitation probability 10 / 70%).
- **Window logic:** sunrise/sunset clipping; best 3-hour block; timezone handling around DST changes (fixtures with `utc_offset_seconds` −18000 and −14400).
- **Missing data:** `null` values in Marine arrays (land cell), shorter marine horizon (8 days) than weather (16 days) → day shows "waves unavailable", not a crash.
- **Reasons text:** two lowest sub-scores + advisories, deterministic order.
- **Units:** SST °C → °F; wave ft; mph.
- Golden fixtures: a calm winter day, a stormy summer afternoon, a cold front (north wind, 6–8 ft seas), a heat wave. Store raw Open-Meteo JSON under `tests/fixtures/openmeteo/` with the request URL and date in a sidecar file.

## 3. Function tests (Agent Console)

- **Auth:** wrong password → 401 and failure counter increments; lockout after N failures; tampered/expired cookie → 401; missing `Origin` or foreign `Origin` on POST → 403; CSRF token mismatch → 403.
- **Allow-list:** table-driven cases: `../netlify.toml`, `src/../netlify/functions/x.mts`, `/etc/passwd`, `SRC/App/x.ts` vs denied paths, `src\\app\\x.ts`, URL-encoded `%2e%2e`, NUL byte, 11 files, 201 KB file, file containing `sk-ant-...` → all rejected; valid paths accepted.
- **Proposal lifecycle:** pending → approve → committed (GitHub mock receives tree/commit/ref calls in order with `force: false`); double approve → second is rejected (ETag); head moved but files untouched → commit on new head; head moved and file changed → `stale`; GitHub 409/422 → proposal stays pending with an error.
- **Chat:** SSE output is well-formed (`event:`/`data:` lines, blank line separators); `refusal` stop reason → friendly error event; tool loop stops at step cap; `propose_change` never triggers a GitHub write.
- **Jobs:** background handler is idempotent when invoked twice with the same id (simulating Netlify's retry); stops at iteration and time caps and saves state.
- **Secrets:** snapshot responses of every endpoint and assert no env var value appears in them.

## 4. End-to-end (Playwright)

Use device emulation (e.g. `devices['iPhone 15']`, `devices['Pixel 7']`) and test:

1. Pick a beach → today's verdict, reasons, 7-day list render; selected beach persists after reload.
2. **Offline:** load once, `context.setOffline(true)`, reload → app shell and last forecast render with "Updated … ago".
3. **Manifest:** fetch `/manifest.webmanifest`, assert required members (name/short_name, id, start_url, display, 192 + 512 icons, `prefer_related_applications` absent) and content type.
4. **Service worker:** registered and controlling the page after first load.
5. **Console:** login (bad then good password), agents list shows name/model/personality, chat streams text from a stubbed Claude endpoint, a proposal card appears, diff renders, Approve opens a confirmation dialog, approve calls the (mocked) endpoint.
6. Error states: Open-Meteo returns 500 or times out → readable error with retry; 429 from our API → "Too many requests, try again in a minute".

Mock Open-Meteo with `page.route()` and recorded fixtures so e2e runs are deterministic; keep one tagged live test for the nightly job.

**PWA audits:** Lighthouse removed its PWA category (Lighthouse 12, Chrome 126). Keep Lighthouse for performance/accessibility/best-practices, and cover installability with the manifest assertions above, Chrome DevTools → Application → Manifest, and real devices.

---

## 5. Accessibility requirements (WCAG 2.2 AA)

WCAG 2.2 (W3C Recommendation, 5 Oct 2023) adds nine success criteria to 2.1 and removes 4.1.1 Parsing. The new ones and what they mean here:

| SC | Level | Beach Day implication |
| --- | --- | --- |
| 2.4.11 Focus Not Obscured (Minimum) | AA | Sticky header / bottom tab bar / install banner must not cover the focused element. |
| 2.4.12 Focus Not Obscured (Enhanced) | AAA | Nice to have. |
| 2.4.13 Focus Appearance | AAA | Nice to have; still use a strong, visible focus ring. |
| 2.5.7 Dragging Movements | AA | If the 7-day strip or hourly chart scrolls by drag/swipe, also provide buttons. |
| 2.5.8 Target Size (Minimum) | AA | Targets ≥ 24×24 CSS px (aim for 44×44 on mobile); beach list rows, day chips, Approve/Reject. |
| 3.2.6 Consistent Help | A | Help/safety links (NWS, flags) in the same place on every screen. |
| 3.3.7 Redundant Entry | A | Don't make users re-enter the beach or password needlessly. |
| 3.3.8 Accessible Authentication (Minimum) | AA | Console login must allow paste and password managers; no puzzles. |
| 3.3.9 Accessible Authentication (Enhanced) | AAA | Nice to have. |

Other must-haves:
- **Never rely on colour alone** for the verdict: always text ("Great beach day") plus an icon with a text alternative. Colours meet contrast: 4.5:1 for text, 3:1 for icons/UI boundaries, in light and dark mode.
- **Zoom and reflow:** no `user-scalable=no`; layout works at 320 CSS px width and 200% text size; respect iOS Dynamic Type via `rem` units.
- **Units read well:** abbreviations have accessible text, e.g. `<abbr title="miles per hour">mph</abbr>`, or visually hidden full words; avoid symbols-only like "↗ 12".
- **Charts:** every chart (hourly temps, waves) has an equivalent text table or summary.
- **Live regions:** announce forecast refresh results politely (`aria-live="polite"`), not every update. For the console's **streamed chat**, don't make a live region of every token: append text into a log (`role="log"`) and announce once when the message completes, or throttle announcements.
- **Dialogs:** the Approve confirmation is a real modal (`<dialog>` with focus trapped and returned, Escape closes, clear title "Approve and deploy 3 file changes?").
- **Motion:** honour `prefers-reduced-motion` (no animated waves); honour `prefers-color-scheme`.
- **Language and structure:** `<html lang="en">`, one `h1` per view, landmarks (`header`, `nav`, `main`), skip link.
- **Install banner (iOS instructions):** dismissible, keyboard reachable, doesn't trap focus or obscure content.
- **Safety copy** (rip currents, lightning) must be reachable by screen readers, not only in images.

### Automated checks with axe in Playwright

Playwright's guide recommends `@axe-core/playwright` for automated scans while stressing that automated tools catch only part of the issues and manual testing is still required. Sketch:

```ts
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("home page has no detectable WCAG A/AA violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
```

Scan each view (home, beach detail, 7-day, console login, agents list, chat, proposal diff, approve dialog open) in light and dark mode. Known exceptions must be listed explicitly with a reason, never silently disabled.

### Manual checks before each release

- VoiceOver on iPhone (installed PWA) and TalkBack on Android: pick a beach, hear verdict + reasons, navigate days.
- Keyboard only on desktop: full console flow including Approve.
- 200% zoom and 320 px width; dark mode; reduced motion.
- Colour-blindness simulation (Chrome DevTools rendering emulation) on the verdict colours.

---

## 6. CI outline (GitHub Actions or Netlify build)

1. `npm ci` → typecheck → lint → Vitest (unit, contract fixtures, functions).
2. Build (fails on invalid `.claude/agents` files).
3. Netlify Deploy Preview builds the PR.
4. Playwright + axe against the Deploy Preview URL (stubs for Claude/GitHub via a preview-only env flag, never real secrets in previews).
5. Nightly: live Open-Meteo smoke test; report schema drift.

Note: the Agent Console's path allow-list forbids agents from editing `.github/**`, `netlify.toml` and test configuration that guards the gate, so CI rules can only be changed by a human.

---

## Sources

- W3C WAI, What's New in WCAG 2.2 — https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- WCAG 2.2 Recommendation — https://www.w3.org/TR/WCAG22/
- Playwright, Accessibility testing — https://playwright.dev/docs/accessibility-testing
- Playwright, Emulation (devices, offline) — https://playwright.dev/docs/emulation
- Chrome for Developers, Lighthouse PWA audits deprecated — https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest
- MDN, Making PWAs installable — https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- Netlify Deploy Previews — https://docs.netlify.com/deploy/deploy-types/deploy-previews/
