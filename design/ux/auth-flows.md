# Auth flows and copy (D6) — Wren

Status: design, phase 2. Owner: `ux-designer-apple-hig` (Wren). Reviewers: `security-engineer` (T10: no account enumeration, return-path rules), `supabase-auth-engineer` (T11: method names, redirect URLs, error cases).
Decision: `docs/decisions.md` D6. Method facts: `knowledge/supabase-auth-engineer/docs/` (cited per section as `[sa:<file>]`). HIG notes: `knowledge/ux-designer-apple-hig/docs/` (cited as `[hig:<page>]`). Copy is linted by `knowledge/ux-designer-apple-hig/examples/03-check-ui-copy.ts` against `03-ui-copy.json`.

## 1. What the person is trying to decide
- **Most people:** "Is it a beach day?" They never need an account. The forecast app (Today, Week, Beaches, About) works fully signed out, online and offline. Nothing asks them to log in. [hig:onboarding: "Postpone nonessential setup flows"]
- **The lead (a `super_admin`):** "Can I get into the console quickly, from my phone, without retyping things?" Login exists for this.
- **A signed-in non-admin who finds `/console`:** "Why can't I see this, and what do I do now?" They get a plain answer, never a blank page or a login loop.

Assumption (plan, "Decisions the lead still needs to make"): the forecast stays usable signed out; login is needed only for the console. If the lead intends otherwise, see Open issue 1.

## 2. Routes and where things live
| Route | Screen | Toolbar title (< 15 chars [hig:toolbars]) | Reached from |
| --- | --- | --- | --- |
| `/about` (Account section) | Account rows: signed-out or signed-in | About | About tab |
| `/auth/login` | Log in | Log In | Account section, console gate, session-ended state |
| `/auth/signup` | Sign up | Sign Up | Log in screen link, Account section |
| `/auth/check-email` | Confirmation sent (sign-up) | Sign Up | After Sign Up submit |
| `/auth/forgot` | Ask for a reset link | Reset Password | "Forgot password?" link |
| `/auth/forgot/sent` | Reset link sent | Reset Password | After Send Reset Link |
| `/auth/callback` | Finishing login (PKCE code exchange) | Log In | Google return, sign-up confirmation link |
| `/auth/reset` | Set a new password | New Password | Reset email link |
| `/console` | Agent Console, or one of its gate states (§5) | Agent Console | Account section (super_admin only), direct URL |

- Auth screens are full pages, not sheets. The email links and the Google redirect leave the app and come back to a URL, so each step needs its own route. A sheet would be lost on the round trip. [hig:sheets: "For complex or prolonged user flows, consider alternatives to sheets."]
- No new tab. Account is a section at the bottom of **About**, so the four-tab IA in `examples/01-beach-picking-flow.md` is unchanged. Account rows are actions and status, which belong in content, not the tab bar. [hig:tab-bars: "Use a tab bar to support navigation, not to provide actions."]
- The **Agent Console** row appears in the Account section only when the browser's own `profiles` read (RLS returns only the caller's row) says `super_admin`. This is a convenience hint. Access is decided only by the functions (401/403). A direct visit to `/console` always shows a clear state (§5), never a blank page.
- `/auth/*` is network-only and never served from the offline shell (`docs/02-pwa-installability.md` §4.1). Offline, every `/auth/*` route shows the offline state (§4.10).
- Each auth screen has a standard back control (the platform Back symbol, not the word "Back" [hig:toolbars]). With no history (opened from an email), back goes to Today.

### Return path after login
- Before leaving for login, Google or an email, the app stores a **return path** in `sessionStorage` (never in the URL, never sent to Supabase). Allowed values are a fixed list of internal paths: `/console`, `/console/*`, `/about`. Anything else, or nothing, returns to `/about`.
- `redirectTo` / `emailRedirectTo` stay the fixed `/auth/callback` and `/auth/reset` URLs from the allow-list [sa:pkce-and-redirect-urls]. No `?next=` parameter exists, so there is no open-redirect surface in our UI. (Review: `security-engineer`.)

## 3. Log out: this device, with a separate "Log Out Everywhere" (answer to the T1 question)
**Decision (UX):** **Log Out** means **this device only** (`signOut({ scope: 'local' })`). A second, clearly named action **Log Out Everywhere** uses `signOut({ scope: 'global' })`. [sa:supabase-js-auth-reference: "the default `scope` is `'global'`. This signs the user out of every device"]

Why:
- People expect "Log out" to affect the device in their hand. Logging the lead's laptop out because they tapped Log Out on their phone would be a surprise, and the library's default does exactly that, so the code must always pass `scope`.
- The lost-phone case is real for the only role that matters (the lead can Approve deploys). It needs a deliberate, findable action, not a side effect.
- Local log out is common and fully recoverable (log in again), so it gets **no confirmation**. [hig:alerts: "Avoid displaying alerts for common, undoable actions"]
- Log Out Everywhere affects devices the person can't see, so it gets one alert that says so honestly, including the access-token window: "There is no way to revoke a user's access token jwt until it expires" [sa:supabase-js-auth-reference], and tokens usually live 1 hour [sa:auth-overview-and-sessions]. The copy does not promise an instant cut-off.
- Placement: Log Out is a normal button. Log Out Everywhere is a plain (non-prominent) button below it, with a one-line description. Neither is the destructive red style (both are deliberate choices [hig:alerts]). Only one prominent button per view [hig:buttons].

Wireframe (About → Account, signed in):
```
┌ Account ─────────────────────────────────┐
│ Logged in as name@example.com            │
│ [ Agent Console              › ]  (super_admin only)
│ [ Log Out ]                              │
│   Log Out Everywhere                     │
│   Logs out this device and every other   │
│   device using this account.             │
└──────────────────────────────────────────┘
```
Alert (Log Out Everywhere):
| Part | Copy |
| --- | --- |
| Title | Log out on all devices? |
| Message | This device and every other device using this account will be logged out. A device that is open right now can keep access for up to an hour. |
| Buttons | **Cancel** (leading, initial focus) · **Log Out Everywhere** (trailing) |

After either log out: go to `/about`, announce "You're logged out." once (polite), focus the About `h1`. Console background jobs that are already running are not cancelled by logging out; they re-check the role when they start (T8, `docs/04`). If the network call fails, the local session is still removed first [sa:supabase-js-auth-reference, `local`], so the person still sees "You're logged out."

## 4. Flows

### 4.1 Signed-out state (About → Account)
```
┌ Account ─────────────────────────────────┐
│ You don't need an account to check the   │
│ forecast. Accounts are for the Agent     │
│ Console.                                 │
│ [ Log In ]      Create an account        │
└──────────────────────────────────────────┘
```
Signed-out is the default. Nothing else in the app changes.

### 4.2 Log in (`/auth/login`)
```
‹                 Log In
Log in to Beach Day                    (h1)
[ G  Continue with Google ]
──────────── or ────────────
Email
[ name@example.com          ]
Password
[ ••••••••         ] [Show Password]
[ Log In ]                     (prominent)
Forgot password?
New to Beach Day? Create an account
```
1. Submit → button shows "Logging in…" with an activity indicator inside it [hig:buttons]. Fields stay editable after an error; nothing is cleared (WCAG 3.3.7).
2. Success → go to the return path (§2). Announce nothing extra; the destination `h1` gets focus.
3. Errors (form-level, in a `role="alert"` box above the Log In button):
   - Wrong email or password, unknown email, or a Google-only account (the library does not distinguish these [sa:supabase-js-auth-reference]): one message, `auth.login.invalid`.
   - Email not confirmed: `auth.login.unconfirmed` + **Resend Link**. This only appears after a correct password, so it does not let a stranger test addresses. (Review: `security-engineer`.)
   - Rate limited: `auth.rateLimited`. Network: `auth.network`.
4. Field errors (empty or badly formed email, empty password) show next to the field, linked with `aria-describedby`, and focus moves to the first invalid field (WCAG 3.3.1, 3.3.3).

### 4.3 Continue with Google
1. Tap **Continue with Google** → button shows "Opening Google…". Store the return path. `signInWithOAuth({ provider: 'google', options: { redirectTo: <site>/auth/callback } })`, PKCE [sa:login-with-google]. A full-page redirect, no popup, no third-party script.
2. Google → Supabase → `/auth/callback?code=…`. The callback screen shows "Logging you in…" (indeterminate progress, `role="status"`), exchanges the code (`detectSessionInUrl`), removes the code from the address bar, then goes to the return path.
3. Errors on `/auth/callback`:
   - Person cancelled at Google (`error=access_denied`): `auth.google.cancelled` + **Try Again** + "Log in with email instead".
   - Anything else (bad or spent code, different browser): `auth.google.failed` + **Try Again**.
- The same button and screen serve first-time and returning Google users. Supabase creates the account on first use; the copy never says "new account created" or "welcome back", so nothing reveals history.
- Google's button branding (logo, colours) is Sable's job and must follow Google's own branding rules (Open issue 4).

### 4.4 Sign up (`/auth/signup`) → confirmation sent
```
‹                 Sign Up
Create an account                      (h1)
[ G  Continue with Google ]
──────────── or ────────────
Email
[                            ]
Password
[                  ] [Show Password]
At least 8 characters.                 (hint, always visible)
[ Sign Up ]                    (prominent)
Already have an account? Log in
```
1. Submit → "Signing up…". `signUp({ email, password, options: { emailRedirectTo: <site>/auth/callback } })`. Email confirmation is on, so no session comes back [sa:password-auth-and-reset].
2. **Always** go to `/auth/check-email`, whether the address is new, already registered, or registered through Google. The library may hide existing accounts [sa:supabase-js-auth-reference, signUp]; our UI must never undo that by branching on the response. The only errors shown on the form are ones that don't depend on the address existing: weak password, badly formed email, rate limit, network.
3. `/auth/check-email`:
```
‹                 Sign Up
Check your email                       (h1, focused)
If name@example.com is new to Beach Day, a
confirmation link is on its way. Open it on
this device, in this browser, to finish.
No email after a few minutes? Check your spam
folder. If you already have an account, log in
or reset your password instead.
[ Resend Link ]   Log in
```
   - "On this device, in this browser": the PKCE verifier lives in the browser that started the flow [sa:pkce-and-redirect-urls]. On iPhone, a link from Mail opens in Safari, not in an installed Home Screen app (separate storage, `ios-android-web-apps` skill). See Open issue 3.
   - **Resend Link** shows the same neutral `auth.signup.resent` whatever happens, then waits 60 seconds before it can be used again (label "Resend Link in 45 s", updated silently, not announced each second).
4. Confirmation link → `/auth/callback` → logged in → return path (default `/about`, announcing "You're logged in."). If the link is expired, used, or opened in another browser: `auth.callback.linkFailed` + **Log In** (the email may already be confirmed even when the code exchange fails; to be confirmed by `supabase-auth-engineer`, Needs §11).

### 4.5 Forgot password → email sent → reset page → new password set
1. `/auth/forgot`: h1 "Reset your password", one Email field (pre-filled if the person typed it on Log In, WCAG 3.3.7), **Send Reset Link**. Calls `resetPasswordForEmail(email, { redirectTo: <site>/auth/reset })`.
2. **Always** go to `/auth/forgot/sent`: `auth.forgot.sent`. Supabase "doesn't reveal whether an account exists" and sends nothing for unknown addresses [sa:password-auth-and-reset]; our copy keeps that neutral. Same 60-second **Resend Link**.
3. Reset email → `/auth/reset?code=…` → exchange (PKCE, `PASSWORD_RECOVERY` event) → form:
```
‹               New Password
Choose a new password                  (h1)
For name@example.com                   (read-only; also the username for password managers)
New password
[                  ] [Show Password]
At least 8 characters.
[ Save Password ]              (prominent)
```
4. **Save Password** → "Saving…" → `updateUser({ password })` → success screen: h1 "Password saved", `auth.reset.done`, **Done** → return path or `/about`.
5. Errors: link expired, used, or opened in a different browser → `auth.reset.linkFailed` + **Send New Link** (→ `/auth/forgot`). Weak password → `auth.password.short`. Same as the old password → `auth.password.same`. Leaked-password check (only if the Supabase plan has it [sa:password-auth-and-reset]) → `auth.password.leaked`.
- One password field with Show Password, not a "confirm password" field. Retyping is redundant entry and hard with a password manager; Show Password lets people check what they typed (WCAG 3.3.7, 3.3.8).

### 4.6 Log out
See §3.

### 4.7 Session-ended state (console)
supabase-js refreshes tokens on its own [sa:auth-overview-and-sessions]. The session ends only when the refresh fails (logged out everywhere from another device, refresh token revoked, long offline) or a function returns 401.
```
Agent Console
Your session ended                     (h1 of an inline panel, focused)
Log in again to continue. Your unsent message is kept.
[ Log In ]
```
- The chat draft stays in memory and in `sessionStorage` for the return trip (draft text only, never a token), and is restored after login (WCAG 3.3.7; 2.2.5 Re-authenticating is AAA but cheap here). The conversation log stays visible above the panel.
- No automatic redirect, no countdown, no time limit on the form (WCAG 2.2.1).

### 4.8 The console gate (`/console` direct visit)
The page asks `GET /api/agents` first and shows "Checking access…" (skeleton + `role="status"`). The **function's answer** decides the state, never client-side role data:
| Result | State | Copy | Actions |
| --- | --- | --- | --- |
| No session (no call made) | Signed out | `console.signedOut` | **Log In** (return path `/console`) |
| 401 | Session ended | §4.7 | **Log In** |
| 403 | No access | `console.noAccess` | **Go to Forecast** · **Log Out** |
| 403 later in the session (role removed) | No access | `console.accessRemoved` | same |
| 503 / network (guard fails closed) | Can't check | `console.checkFailed` | **Try Again** |
| 200 | Console | — | — |

No-access wireframe:
```
Agent Console
You don't have access                  (h1, focused)
The Agent Console is only for Beach Day
admins. You're logged in as name@example.com.
[ Go to Forecast ]   Log Out
```
- Never redirect a signed-in user to Log In on 403 (no loop). Showing their own email helps them notice a wrong account; it's their own data.
- The signed-out console state offers **Log In** only. It doesn't push Sign Up, because an account alone doesn't open the console.

### 4.9 Agents entry hidden for non-super_admin
- Account section shows the **Agent Console** row only for `super_admin` (hint from the caller's own `profiles` row). For everyone else the row is absent, not disabled, so nobody wonders what it is.
- The direct URL always resolves to a §4.8 state.

### 4.10 Offline on auth screens
All `/auth/*` routes and the console gate: `auth.offline` ("You're offline. Connect to log in.") with **Try Again**. The forecast tabs keep working offline as before.

## 5. Form fields (autofill, paste, no puzzles)
| Field | Screens | `type` | `autocomplete` | Other |
| --- | --- | --- | --- | --- |
| Email | Log in, Sign up, Forgot | `email` | `email` (supabase-auth skill) | `autocapitalize="none"`, `spellcheck="false"`, `inputmode="email"` |
| Password | Log in | `password` | `current-password` | Show Password toggle |
| Password | Sign up, Reset | `password` | `new-password` | `minlength="8"`, `passwordrules="minlength: 8;"` (lets iOS suggest a strong password), hint "At least 8 characters." linked by `aria-describedby` |
| Account (read-only) | Reset | `email` | `username` | visible "For name@example.com", `readonly` |
- Paste is never blocked. No CAPTCHA, puzzle, or "type these characters" step (WCAG 3.3.8). If `security-engineer` later wants bot protection, it must be a non-interactive check and fit the CSP (Open issue 5).
- Visible labels above fields; placeholders are not labels (WCAG 3.3.2). Input purpose is programmatic (WCAG 1.3.5).
- Show Password is a real `<button type="button">` with `aria-pressed`; its label switches between "Show Password" and "Hide Password". It never moves focus.
- Validate on submit, not on every keystroke. Don't disable the submit button; explain instead (WCAG 3.3.1).

## 6. Copy deck
Sentence case for headings and messages; title case for buttons, matching `03-ui-copy.json` [hig:writing: pick one style per element type]. "Log in / Log out / Sign up" everywhere; never "Sign in" or "Sign out", to keep one vocabulary. No "we"/"our"/"us" [hig:writing: "Avoid 'we.'"]. `{email}` is the address the person typed.

| ID | Copy |
| --- | --- |
| auth.login.h1 | Log in to Beach Day |
| auth.login.invalid | Email or password is incorrect. Try again, reset your password, or use Continue with Google if you signed up that way. |
| auth.login.unconfirmed | Confirm your email to log in. Open the link sent when you signed up, or get a new one. |
| auth.login.progress | Logging in… |
| auth.google.progress | Opening Google… |
| auth.callback.progress | Logging you in… |
| auth.google.cancelled | Logging in with Google was cancelled. |
| auth.google.failed | Couldn't log in with Google. Try again, or use your email and password. |
| auth.signup.h1 | Create an account |
| auth.signup.progress | Signing up… |
| auth.signup.sent.h1 | Check your email |
| auth.signup.sent | If {email} is new to Beach Day, a confirmation link is on its way. Open it on this device, in this browser, to finish. |
| auth.signup.help | No email after a few minutes? Check your spam folder. If you already have an account, log in or reset your password instead. |
| auth.signup.resent | If {email} is new to Beach Day, a new link is on its way. |
| auth.callback.linkFailed | This link has expired, was already used, or was opened in a different browser. If you already confirmed your email, log in. |
| auth.forgot.h1 | Reset your password |
| auth.forgot.sent | If an account exists for {email}, a reset link is on its way. Open it on this device, in this browser. |
| auth.reset.h1 | Choose a new password |
| auth.reset.done | Your new password is saved, and you're logged in. |
| auth.reset.linkFailed | This reset link has expired, was already used, or was opened in a different browser. Ask for a new one on this device. |
| auth.password.hint | At least 8 characters. |
| auth.password.short | Choose a password with at least 8 characters. |
| auth.password.same | Choose a password that's different from your current one. |
| auth.password.leaked | This password has appeared in a data breach. Choose a different one. |
| auth.password.empty | Enter your password. |
| auth.email.invalid | Enter an email address, like name@example.com. |
| auth.rateLimited | Too many attempts. Wait a few minutes, then try again. |
| auth.network | Can't reach the login service. Check your connection, then try again. |
| auth.offline | You're offline. Connect to log in. |
| auth.loggedIn | You're logged in. |
| auth.loggedOut | You're logged out. |
| account.signedOut | You don't need an account to check the forecast. Accounts are for the Agent Console. |
| account.signedIn | Logged in as {email} |
| account.everywhere.hint | Logs out this device and every other device using this account. |
| console.checking | Checking access… |
| console.signedOut | Log in to open the Agent Console. It's only for Beach Day admins. |
| console.sessionEnded | Your session ended. Log in again to continue. Your unsent message is kept. |
| console.noAccess.h1 | You don't have access |
| console.noAccess | The Agent Console is only for Beach Day admins. You're logged in as {email}. |
| console.accessRemoved | You no longer have access to the Agent Console. |
| console.checkFailed | Can't check your access right now. Try again in a minute. |

Buttons: Log In · Sign Up · Continue with Google · Send Reset Link · Resend Link · Send New Link · Save Password · Show Password / Hide Password · Log Out · Log Out Everywhere · Go to Forecast · Try Again · Done · Cancel.
Links: Forgot password? · Create an account · Log in · Log in with email instead.

**Never** (enumeration, D6 + supabase-auth skill): "No account found", "This email is already registered", "Account already exists", "Welcome back", "We've created your account", or any copy, timing, redirect or button that differs by whether an address has an account. The checker enforces the wording part (§9).

## 7. Accessibility requirements per flow (WCAG 2.2 AA)
| Requirement | Where | Criterion |
| --- | --- | --- |
| One `h1` per screen; on route change focus moves to the `h1` (`tabindex="-1"`) | every auth screen, console gate states | 2.4.3 Focus Order, 2.4.6 |
| Focus order = visual order: Google button → email → password → Show Password → submit → links | Log in, Sign up | 2.4.3 |
| Form-level errors in a `role="alert"` box above the submit button; field errors linked by `aria-describedby`, `aria-invalid="true"`, focus to first invalid field | all forms | 3.3.1, 3.3.3, 4.1.3 |
| Progress text ("Logging in…", "Checking access…") in `role="status"`, announced once | submit, callback, console gate | 4.1.3, [hig:loading] |
| Log out result announced once, politely | §3 | 4.1.3 |
| Resend countdown not announced per second; only "Link sent" once | check-email, forgot sent | 4.1.3 |
| Log Out Everywhere: `<dialog>` (alertdialog semantics), focus starts on Cancel, Escape = Cancel, focus returns to the trigger | §3 | 2.4.3, [hig:alerts] |
| Targets ≥ 44×44 pt (minimum 24×24 CSS px), 8 px+ between Log Out and Log Out Everywhere | all | 2.5.8, [hig:buttons] |
| Sticky toolbar never hides a focused field when the keyboard is up; `scroll-padding-top` | all forms | 2.4.11 |
| Paste and password managers allowed; no puzzles; `autocomplete` on every field | all forms | 3.3.8, 1.3.5 |
| Don't re-ask: email carried from Log in to Forgot; account shown read-only on Reset; chat draft kept on session end | §4.5, §4.7 | 3.3.7 |
| No time limits on forms; session end preserves work | §4.7 | 2.2.1 |
| Account section in the same place (About, bottom) on every visit; safety links unchanged | About | 3.2.6 |
| Reflow at 320 CSS px and 200% text; the "or" divider and Google button stack, never truncate | all | 1.4.10, 1.4.4 |
| Error and state never shown by colour alone: icon + text | errors, no-access | 1.4.1 |
| `axe` scan of every auth screen and every console gate state, light and dark | QA | `docs/05` §5 |

## 8. Security-relevant UX rules (for T10 review)
1. No enumeration: sign-up always goes to the same "Check your email" screen; forgot always goes to the same "sent" screen; login has one invalid-credentials message. Resend shows the same text whatever happens.
2. No `?next=` or return URL in any link; the return path is an allow-listed internal path in `sessionStorage`.
3. The `code` is removed from the address bar after exchange; no token or code is ever shown, logged, or put in analytics.
4. The Agents row is a hint only; every console state comes from the function's 401/403/200.
5. The 403 screen shows only the caller's own email.
6. Log out always passes `scope`; "Log Out" = `local`, "Log Out Everywhere" = `global`, and the copy states the up-to-an-hour access-token window.

## 9. Copy checks
`knowledge/ux-designer-apple-hig/examples/03-ui-copy.json` now carries the auth buttons, alert, toolbar titles and messages. `03-check-ui-copy.ts` was extended to:
- accept the auth verbs (log, sign, continue, send, resend, show, hide, go) and keep short prepositions ("with") lower case in title case;
- reject account-enumeration phrases ("no account found", "already registered", "already exists", "user not found", …);
- reject "sign in" / "sign out" so the app keeps one vocabulary;
- reject "click here" style link text.

## 10. Open issues
1. **Why would a non-admin sign up?** D6 asks for public sign-up, but a `user` account unlocks nothing today. The Account copy says so honestly ("Accounts are for the Agent Console"). The lead may prefer to hide Sign Up (invite only) or plan user features (saved beaches across devices). Not reopening D6; raising it.
2. **Privacy notice.** Sign-up collects an email. A short privacy line and link under Sign Up is probably needed; no privacy page exists. Lead / `security-engineer`.
3. **iPhone installed app + email links.** A confirmation or reset link from Mail opens in Safari, which has separate storage from the Home Screen app, so the PKCE verifier isn't there. Copy says "on this device, in this browser", and the link-failed states recover, but it's still a rough edge. Device test (already a `docs/02` item for Google); add the email links to it.
4. **Google button branding.** Google publishes branding rules for its sign-in button; not in any knowledge folder. Re-check https://developers.google.com/identity/branding-guidelines before Sable specs the button.
5. **Bot protection.** If abuse appears, any CAPTCHA must be non-interactive (WCAG 3.3.8) and would add a third-party script against the strict CSP. Needs a decision before anyone adds one.
6. **`autocomplete="email"` vs `"username"` on the login email field.** The skill says `email`; some password managers key on `username`. Keep `email` per the skill; QA to test iCloud Keychain and Google Password Manager.
7. `docs/02-pwa-installability.md` §4.1 says "Connect to sign in"; this deck uses "Connect to log in". Small wording sync for `pwa-mobile-engineer`.

## 11. Needs from other experts
- `security-engineer`: confirm "Log Out" = `local` + separate "Log Out Everywhere" = `global` (§3), and whether the up-to-1-hour access-token window after Log Out Everywhere is acceptable for the console or needs a server-side session check. Confirm the return-path rule (§2) and that "Email not confirmed" after a correct password is acceptable (§4.2).
- `supabase-auth-engineer`: confirm (a) with confirmation on, `signUp` for an existing address returns no error and our single "Check your email" screen holds; (b) after a confirmation link whose PKCE exchange fails in another browser, the email is still confirmed so "log in" is correct advice; (c) the error codes to map: invalid credentials, email not confirmed, weak password, same password, rate limit, `access_denied` on the callback.
- `ui-designer-apple-liquid-glass` (Sable): visual specs for the auth form, the Google button (Open issue 4), the Account section, the Log Out Everywhere alert, and the console gate states.
- `frontend-engineer`: build from §2–§7; IDs in §6 are the string keys.
- `qa-engineer`: Playwright cases for each state in §4.8 and each enumeration rule in §8; axe on every screen; device test of email links into an installed iPhone app.
