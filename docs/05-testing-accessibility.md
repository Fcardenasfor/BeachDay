# 05 — Testing and accessibility

Researched 2026-12-13; updated for D6 (Supabase Auth) the same day. Sources: W3C "What's New in WCAG 2.2", Playwright's accessibility-testing guide, Chrome's note on Lighthouse PWA audits, plus the platform docs cited in the other files.

---

## 1. Test strategy at a glance

| Layer | Tool | What it covers | Runs |
| --- | --- | --- | --- |
| Unit | Vitest | `src/scoring` (gates, sub-scores, verdicts, best window), unit conversions, Open-Meteo parsing, path allow-list, model mapping | every commit |
| Contract | Vitest + zod | Recorded Open-Meteo responses match our schemas; a **nightly** live smoke test detects API changes | commit (fixtures) / nightly (live) |
| Function | Vitest, calling handlers with `new Request(...)`; `fetch` mocked (msw or a stub) for Claude, GitHub and Supabase; test tokens signed with a local ES256 key and a local JWKS | the D6 auth guard on every protected function, rate-limit/budget logic, chat SSE framing, propose/approve, conflict handling | every commit |
| Database (RLS) | SQL suite on PGlite (Postgres in WASM, no network); also on a native Postgres when installed | `public.profiles` migration, trigger, grants and policy (D6) | every commit |
| End-to-end | Playwright (mobile emulation) against `netlify dev` locally and against each **Deploy Preview** URL in CI | user journeys, offline, install metadata, console flows with a fake Claude backend, auth flows with Supabase mocked | every PR |
| Accessibility | `@axe-core/playwright` inside the e2e suite + manual checks | WCAG 2.2 A/AA | every PR + before release |
| Real devices | Manual checklist | iOS Add to Home Screen, Android install, **Google sign-in from the installed app**, VoiceOver/TalkBack | before release |

Rules for the agent team:
- No test may call the real Claude API, write to the real GitHub repo or touch a real Supabase project or Google. Use recorded fixtures and stubs; test keys are placeholders only (`sb_publishable_TESTONLY...`), and the Supabase secret and `service_role` keys never appear in any test except negative tests that prove they are refused; the Approve flow is tested against a mocked GitHub API (and, once, manually against a throwaway branch).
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

- **Auth guard (D6), on every protected function.** The guard lives at `netlify/functions/_lib/auth/guard.mts` (ADR 0002); tests import it from there. Cases below apply to every function that calls it (chat, agents list, proposals, job status, stream, approve), table-driven so a new function without a case fails the suite. Pattern and reference tests: `knowledge/supabase-auth-engineer/examples/02-auth-guard/` (jose ES256 + local JWKS; the lookup is a mocked `fetch`):
  - **401** (and **no profiles call** at all): no `Authorization`, non-Bearer scheme, malformed token, expired, bad signature, wrong `iss`, wrong `aud`, `role` claim `anon` or `service_role`, missing or non-UUID `sub`, `alg: none`, HS256. Response is `{"error":"unauthorized"}` with `Cache-Control: no-store` and `WWW-Authenticate: Bearer`, and never echoes the token or claims.
  - **403:** valid token and role `user`; valid token and no profile row; a token whose `user_metadata` claims `super_admin` (metadata is ignored).
  - **200:** valid token and `super_admin`. Assert the role lookup sends `apikey` = the publishable key and `Authorization` = the caller's token.
  - **No caching:** call with `super_admin`, demote in the mock, call again: the second call is 403. A second user's token never sees the first user's role.
  - **Fail closed:** profiles lookup returns 401 -> 401; 500, 503 or a network error -> 503 (`auth_unavailable`), one attempt, never 200.
  - **Config:** the guard refuses to start with a key that is not `sb_publishable_...`, and with a secret or legacy `eyJ...` key.
  - **Origin:** missing or foreign `Origin` on a state-changing request -> 403, even with a valid `super_admin` token (defence in depth; kept).
  - **Role changes:** no function, route or tool writes `profiles` (grep-style test over the handlers for `profiles` writes, plus the RLS suite below).
  - *Superseded by D6, do not write:* wrong password and lockout counters, tampered or expired `bd_session` cookie, CSRF-token mismatch. Supabase Auth owns passwords, lockout and sessions, and bearer tokens are not sent automatically by the browser. Their old tests are removed with the old design, not skipped.
- **RLS and roles (D6)**, SQL suite on PGlite. **Location (answer to `software-architect`):** the `.sql` test files stay at `supabase/tests/` (owned by `supabase-auth-engineer`, next to the migration they test). QA owns the runner: a Vitest file under `tests/` loads the migration from `supabase/migrations/` and every file in `supabase/tests/` into PGlite, so `npm test` runs it on every commit and a new migration without tests cannot go unnoticed. `knowledge/supabase-auth-engineer/examples/01-profiles-rls/` is the reference, and the migration must pass the same cases:
  - the sign-up trigger creates a row with role `user`; `role` in `raw_user_meta_data` at sign-up or set later has no effect;
  - a user reads only their own row; `anon` reads nothing;
  - a user cannot update their own role, cannot insert a profile (not even for another id) and cannot delete one;
  - the check constraint rejects any role except `user` and `super_admin`; the owner's promotion (the runbook SQL) works; deleting the auth user cascades;
  - catalog checks: RLS enabled, exactly one SELECT policy `to authenticated`, select-only grants, `handle_new_user` is `security definer` with an empty `search_path`, execute revoked from `public`, `anon` and `authenticated`.
  - Mutation check: weakening any of these (for example adding an update grant) makes a test fail. Never relax a test to get green.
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
5. **Console** (after sign-in, see 7 and 8): agents list shows name/model/personality, chat streams text from a stubbed Claude endpoint, a proposal card appears, diff renders, Approve opens a confirmation dialog, approve calls the (mocked) endpoint. (Login is replaced by journeys 7 and 8 for D6.)
6. Error states: Open-Meteo returns 500 or times out → readable error with retry; 429 from our API → "Too many requests, try again in a minute".

7. **Auth flows (D6), Supabase mocked** with `page.route('https://<project-ref>.supabase.co/**')` answering `/auth/v1/signup`, `/token` (`grant_type=password` and `pkce`), `/recover`, `/user`, `/logout` and `/rest/v1/profiles`. Answer the CORS preflight (`OPTIONS`) too, or supabase-js calls fail. The page runs the **real supabase-js**; only HTTP is faked. Runnable reference: `knowledge/qa-engineer/examples/03-auth-e2e/`.
   - **Sign up:** `POST /auth/v1/signup` carries `redirect_to` = `<site>/auth/callback` and an S256 `code_challenge`; the screen says only "check your email" (same copy whether or not the address exists); no session until the link is used.
   - **Log in:** wrong password then right password (use `fill`, which behaves like paste: paste and password managers must work, WCAG 3.3.8); the error is neutral and does not name the field.
   - **Role user:** the Agents link is not rendered; opening `/agents` shows a plain "You don't have access" (the function returned 403), not a login loop. **Role super_admin:** the link shows and the list loads. The test asserts the function received `Authorization: Bearer <access token>` and never the refresh token.
   - **Google round trip (PKCE):** click Continue with Google; assert the `/auth/v1/authorize` URL has `provider=google`, `redirect_to` = `/auth/callback` and `code_challenge_method=s256`; fulfil it with a 302 to `/auth/callback?code=<test code>`; assert the `grant_type=pkce` exchange sends that code and a `code_verifier` whose SHA-256 (base64url) equals the challenge, the code leaves the address bar, and the app lands signed in. Also: an expired or reused code shows a plain error with a way back.
   - **Reset:** `POST /auth/v1/recover` with `redirect_to` = `/auth/reset` and neutral copy; opening `/auth/reset?code=...` shows the new-password form; `PUT /auth/v1/user` carries the access token.
   - **Log out:** `POST /auth/v1/logout?scope=local`, local session cleared, back on login. Signed out, `/agents` redirects to login.
   - **Keys:** every captured Supabase request has `apikey` = the placeholder publishable key; no request, header, URL or body contains `sb_secret_` or `service_role`.
   - **Cache Storage stays clean (needs the real service worker, so it runs in the app suite, not the stand-in example):** after sign-in, sign-up, Google round trip and reset, list every cache with `caches.keys()` and `cache.keys()` in the page; none may hold a URL under `/auth/`, `/api/` or `*.supabase.co`, and the `/auth/callback` and `/auth/reset` documents are not cached either. **Offline callback:** `context.setOffline(true)`, open `/auth/callback?code=...`; the page shows the plain offline message ("Connect to the internet to finish signing in", exact copy from `ux-designer-apple-hig`), never a blank page, the cached forecast shell, or a login loop.
   - **Deploy Preview:** run auth e2e against the Deploy Preview URL only if `security-engineer` has approved preview redirect URLs (open item in `docs/06-supabase-auth.md`); otherwise run it against `netlify dev` or a local preview. Supabase is always mocked, never the real project.
8. **Console journey** (mocked): signed out -> login page; role `user` -> "no access"; `super_admin` -> agents list -> streamed reply -> proposal card -> diff -> Approve dialog (focus trap, Escape returns focus) -> mocked commit success whose message holds `Approved-by: supabase:<uuid>` and never an email.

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
| 3.3.8 Accessible Authentication (Minimum) | AA | Sign-in, sign-up and reset must allow paste and password managers (`autocomplete="email"`, `"current-password"`, `"new-password"`); no puzzles or CAPTCHA that needs recall or transcription. Continue with Google is an alternative method. |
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

Scan each view (home, beach detail, 7-day, **login, sign-up and check-your-email state, forgot password, auth callback error, reset password, "no access" page**, agents list, chat, proposal diff, approve dialog open) in light and dark mode, including the error and message states (axe sees only what is rendered). Known exceptions must be listed explicitly with a reason, never silently disabled.

### Manual checks before each release

- VoiceOver on iPhone (installed PWA) and TalkBack on Android: pick a beach, hear verdict + reasons, navigate days.
- Keyboard only on desktop: full sign-in (including Continue with Google) and console flow including Approve.
- Auth screens with VoiceOver and TalkBack: field labels, error and message regions announced once, focus moves to the heading or message after a state change.
- 200% zoom and 320 px width; dark mode; reduced motion.
- Colour-blindness simulation (Chrome DevTools rendering emulation) on the verdict colours.

### Device checks for auth (D6), before each release
Run on real phones against the production-like build with a throwaway test account, never the lead's account.

| # | Device and mode | Steps | Expected |
| --- | --- | --- | --- |
| A1 | **iPhone, installed iOS Home Screen app (standalone), Continue with Google** | Add to Home Screen, open from the icon, tap Continue with Google, finish Google sign-in. | Record where Google opens: in-app, or the system browser (Safari). **Pass:** you end up signed in inside the installed app. If the return lands in Safari instead, the standalone app has its own storage on iOS, so the PKCE `code_verifier` saved by the app is not there and the code exchange fails; record exactly what the user sees, and report it as a blocking issue to the orchestrator (candidate fixes belong to `pwa-mobile-engineer`, `supabase-auth-engineer` and `ux-designer-apple-hig`: a clear fallback to email and password, or finishing in Safari). Never leave a dead-end or a login loop. |
| A1b | iPhone, installed app: Google, Safari fallback | If A1 opened Safari, finish there, then return to the installed app. | A clear next step is shown; email and password still works in the installed app. |
| A2 | iPhone, installed app: email and password | Sign up, tap the emailed confirmation link, then sign in. | The confirmation link opens in Safari (not the app). Check the page says plainly what to do next, and that signing in inside the installed app works afterwards. |
| A3 | iPhone, installed app: password reset | Request a reset from the installed app, open the emailed link, set a new password, sign in. | Record where the link opens (installed app or Safari). It must land on `/auth/reset` and the new password must save and work. No dead end. |
| A4 | iPhone Safari tab, Continue with Google | Same as A1 without installing. | Signed in; the code is removed from the address bar; back button does not loop. |
| A5 | Android Chrome, installed (WebAPK), and Samsung Internet | Continue with Google, email sign-in, and the reset link from the installed app. | Google returns into the installed app signed in; the reset link lands on `/auth/reset` and works. Record which browser handled each link. |
| A6 | Both phones, installed app | Sign in as a `user`, then as `super_admin`; close and reopen the app; go offline. | Session survives reopen; `user` sees no Agents link and "no access" on `/agents`; offline shows the cached forecast and an offline notice for the console, never a login loop. |
| A7 | Both phones | Log out, then press back. | Signed out; no console content shown from history. |
| A8 | Both phones, VoiceOver and TalkBack | Walk sign in, error, reset. | Labels read, errors announced once, focus placement sensible, 44 px targets, 200% text works at 320 px. |

#### Release smoke test on production (from `docs/06-supabase-auth.md` §10; the lead or QA with a throwaway address)
Run after any Supabase, Netlify auth, redirect URL or Google client change, and before each release sign-off. Tick each in `docs/qa/`:
- [ ] 1. Sign up with a new address you control. The confirmation email arrives and its link lands on `/auth/callback` signed in.
- [ ] 2. Log out, then log in with the password.
- [ ] 3. Forgot password. The email link lands on `/auth/reset`, a new password saves, and the new password works.
- [ ] 4. Continue with Google lands on `/auth/callback` signed in.
- [ ] 5. As that non-admin user, the Agents page says "You don't have access" (403), not a login loop, and the Agents link is hidden.
- [ ] 6. As the `super_admin`, the console opens. Then delete the test user (`docs/06-supabase-auth.md` §9.1.4).

Record the device, OS and browser version, and the result in `docs/qa/` release sign-off. A1 is the highest risk: iOS standalone web apps keep storage separate from Safari, and an OAuth return into a different context breaks PKCE. If A1 fails, the release is blocked until the lead decides the fallback.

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
