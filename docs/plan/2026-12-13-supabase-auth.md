# Plan: login with Supabase Auth and a super_admin-only Agent Console (docs, team and knowledge only)

Goal (lead, 2026-12-13): add Supabase Auth (email and password: sign up, log in, log out, forgot password; plus Continue with Google), a `profiles` table with a protected `role`, and the rule that only `super_admin` can open the Agents page, chat or Approve. Every Netlify Function checks the access token and the role on every request. Only the project URL and the publishable key are used, never the secret key. Add a `supabase-auth-engineer` agent with skills, a knowledge folder and a brain in `docs/agent-brains.md`. Update the roster, decision records, security docs and build plan. **Don't build the app:** no `src/`, `netlify/functions/` or app `package.json`. SQL and TS in knowledge examples are fine and must be run.

Decisions: **D6 (new, recorded 2026-12-13 by the orchestrator from the lead's request)** amends D1 and supersedes D4's "console password gate" line. D3 and D5 are unchanged. Read `docs/decisions.md` first.
Phase: 0 (team setup) for wave 1, then 2 (design) for waves 2–4. No build phase opens.

## Status at a glance (2026-12-13)
- **Done (orchestrator):** D6 in `docs/decisions.md`, D1 consequences note, D4 line marked superseded, and "Still open" item 4. This plan.
- **Blocked:** dispatch. This orchestrator ran as a subagent with `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1`, so it had no Agent tool and could not spawn experts. It did **not** work around that by launching nested `claude` processes, and it did not do the experts' work itself, because the lead asked for the team process with independent experts and reviews. **Next step:** a session that can spawn agents dispatches the briefs below, wave by wave: `claude --agent orchestrator` as the main thread, or the main session itself. Wave 1 is a single `agent-builder` call. Wave 2 is six Agent calls in one message.
- **Plan check:** the repo checker can't check this plan yet. Its `TEAM` set lacks `supabase-auth-engineer`, and it always asserts the example plan's waves, even when given another file. T1 fixes both. A scratch copy with only those two changes was run on this plan and passed; the output is under Evidence.

## Task table

```json
[
  {"id":"T1","owner":"agent-builder","paths":[".claude/agents/",".claude/skills/","knowledge/supabase-auth-engineer/","knowledge/orchestrator/examples/02-check-plan.ts","knowledge/agent-builder/","knowledge/package.json","knowledge/package-lock.json","knowledge/README.md","docs/agent-brains.md","docs/agents/","docs/expert-roster.md","CLAUDE.md"],"deps":[],"done":"claude plugin validate .claude/agents and .claude/skills pass; check-agents.ts passes with 14 agents; 02-check-plan.ts passes on this plan; cd knowledge && npm run verify passes in full including the new supabase-auth-engineer examples"},
  {"id":"T2","owner":"security-engineer","paths":["docs/04-agent-console.md","docs/security/","knowledge/security-engineer/","knowledge/verify.sh"],"deps":["T1"],"done":"docs/04 §4 rewritten for D6 with the password gate marked superseded; docs/security/threat-model.md exists; security examples pass under npm run verify"},
  {"id":"T3","owner":"pwa-mobile-engineer","paths":["docs/02-pwa-installability.md"],"deps":["T1"],"done":"docs/02 no longer says password-gated; service worker never caches /api/**, Supabase origin responses or the auth callback; diff limited to auth-related lines"},
  {"id":"T4","owner":"software-architect","paths":["docs/03-architecture.md","docs/adr/","docs/README.md"],"deps":["T1"],"done":"docs/03 §1-§2 and §5 show Supabase in the diagram and data flow; ADR 0001 (profiles-role lookup vs custom access-token claims) accepted; docs/README.md indexes docs/06 and docs/agent-brains.md"},
  {"id":"T5","owner":"ux-designer-apple-hig","paths":["design/ux/","knowledge/ux-designer-apple-hig/"],"deps":["T1"],"done":"design/ux/auth-flows.md covers every flow and state with copy; 03-check-ui-copy.ts passes with the new auth strings"},
  {"id":"T6","owner":"qa-engineer","paths":["docs/05-testing-accessibility.md","knowledge/qa-engineer/"],"deps":["T1"],"done":"docs/05 adds RLS, guard, Playwright auth (mocked Supabase and Google) tests; the old password tests are marked superseded; qa examples pass under npm run verify"},
  {"id":"T7","owner":"supabase-auth-engineer","paths":["docs/06-supabase-auth.md"],"deps":["T1"],"done":"docs/06 runbook covers Supabase project settings, Site URL and redirect allow-list (prod + deploy previews), Google Cloud OAuth client, email confirmation, the first super_admin SQL statement, and key rules; every step cites a knowledge note"},
  {"id":"T8","owner":"agent-console-engineer","paths":["docs/04-agent-console.md"],"deps":["T2"],"done":"docs/04 §2, §3, §5, §6, §7 use the auth guard on every function; Approve requires super_admin and records the Supabase user id in the commit message; §4 untouched"},
  {"id":"T9","owner":"netlify-engineer","paths":["docs/03-architecture.md","knowledge/netlify-engineer/"],"deps":["T4"],"done":"docs/03 §3-§4, §6-§7 and the netlify.toml sketch list SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (no secret key) and the Supabase origin in connect-src; 01-check-netlify-toml.ts passes with the new CSP and rejects a secret key"},
  {"id":"T10","owner":"security-engineer","paths":[],"deps":["T3","T5","T6","T7","T8","T9"],"done":"written review (Approve or Request changes with file:line findings) of knowledge/supabase-auth-engineer examples, the new skills and every auth text in docs 02-06, design/ux and docs/agent-brains.md"},
  {"id":"T11","owner":"supabase-auth-engineer","paths":[],"deps":["T3","T5","T6","T7","T8","T9"],"done":"consistency review: docs 03/04/05, design/ux/auth-flows.md and docs/security agree with its knowledge notes (key names, claims, 401/403, RLS, redirect URLs)"},
  {"id":"T12","owner":"software-architect","paths":[],"deps":["T3","T5","T6","T7","T8","T9"],"done":"owner review of netlify-engineer's docs/03 edits and the docs/04 function contracts against ADR 0001"}
]
```

## Waves (computed by the checker)
wave 1 = T1 · wave 2 = T2+T3+T4+T5+T6+T7 · wave 3 = T8+T9 · wave 4 = T10+T11+T12 (read-only reviews) · then wave 5 = fixes routed back to each author (one brief per blocking finding), re-review, then final checks and the commit by the orchestrator.

Why it's serialized like this:
- `docs/04` is shared: security-engineer writes §4 (T2), then agent-console-engineer writes the other sections (T8).
- `docs/03` is shared: software-architect writes §1, §2 and §5 (T4), then netlify-engineer writes §3, §4, §6, §7 and the `netlify.toml` sketch (T9).
- `knowledge/verify.sh` is edited only by T1 (new examples) and T2 (security examples), and they don't run in parallel.

## Reviews (routing)
| Change | Author | Reviewers |
| --- | --- | --- |
| New agent, skills, brains, roster, CLAUDE.md | agent-builder | orchestrator (conventions, roster sync) + human (`.claude/**`). Auth content of the skills: security-engineer (T10) |
| knowledge/supabase-auth-engineer examples | agent-builder | security-engineer (T10), supabase-auth-engineer (T11) |
| docs/04 §4, docs/security | security-engineer | supabase-auth-engineer (T11), agent-console-engineer (reads §4 as T8 input) |
| docs/04 other sections | agent-console-engineer | security-engineer (T10), software-architect (T12) |
| docs/03, ADR | software-architect, netlify-engineer | security-engineer (T10), each other (T12, and netlify-engineer reads §1/§2 as T9 input) |
| docs/02 | pwa-mobile-engineer | security-engineer (T10) |
| design/ux | ux-designer-apple-hig | security-engineer (T10: no account enumeration in copy), supabase-auth-engineer (T11) |
| docs/05 | qa-engineer | security-engineer (T10), supabase-auth-engineer (T11) |
| docs/06 | supabase-auth-engineer | security-engineer (T10) |

## Final checks (orchestrator, after wave 5)
1. `claude plugin validate .claude/agents` and `claude plugin validate .claude/skills`
2. `node --experimental-strip-types knowledge/agent-builder/examples/03-eval/check-agents.ts` (14 agents)
3. `node --experimental-strip-types knowledge/orchestrator/examples/02-check-plan.ts docs/plan/2026-12-13-supabase-auth.md`
4. `cd knowledge && npm run verify`: paste the summary line.
5. `grep -rn -i "service_role\|sb_secret_" --exclude-dir=node_modules .`: every hit must be "never use" text or a negative test.
6. `git diff --stat` matches the task paths. There's no `src/`, `netlify/functions/` or root `package.json`.
7. Commit on `claude/cool-cannon-rqu8on` with the trailers. Don't push.

---

## Shared rules for every brief (paste them into each brief)
```
Project: Beach Day, repo /home/user/BeachDay (branch claude/cool-cannon-rqu8on). Read CLAUDE.md, docs/decisions.md (especially D6, new today, which amends D1 and supersedes the password gate in D4), docs/expert-roster.md §1, and every file in your knowledge/<your-name>/ folder first. Prefer the knowledge folder over memory. decisions.md wins over everything.
This is docs, team and knowledge work only. Do not create src/, netlify/functions/ or a root package.json. Do not touch a live Supabase project (docs search only). No secrets, no real keys, no personal email addresses in any file. Use placeholders like https://<project-ref>.supabase.co and sb_publishable_... only.
Never name the Supabase secret key (sb_secret_...) or the legacy service_role key except to say it is never used.
Do not commit or push. Edit only the paths in "You may edit".
Hand-off: Summary · Files changed (git diff --stat) · Tests run (paste output) · Decisions/assumptions · Open issues · Needs from other experts.
```

## D6 control summary (paste it into every wave-2/3 brief)
```
- Browser: supabase-js with the project URL and publishable key only (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY; public by design). PKCE flow.
- Email/password: signUp (email confirmation on), signInWithPassword, signOut, resetPasswordForEmail(email, { redirectTo: <site>/auth/reset }) then updateUser({ password }).
- Google: signInWithOAuth({ provider: 'google', options: { redirectTo } }), PKCE; Google Cloud OAuth client whose authorized redirect URI is https://<project-ref>.supabase.co/auth/v1/callback; Supabase Site URL + redirect allow-list for production and Netlify deploy previews.
- Functions: read Authorization: Bearer <access token>; on EVERY request verify signature (project JWKS at /auth/v1/.well-known/jwks.json, asymmetric keys, or auth.getClaims()/getUser()), iss = https://<project-ref>.supabase.co/auth/v1, aud = authenticated, exp. Then read role from public.profiles with a supabase-js client built from the publishable key + the caller's token (RLS returns only their row). 401 = missing/invalid token; 403 = role != super_admin. No caching across requests unless security-engineer approves. Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY. Never the secret or service_role key.
- profiles: id uuid pk references auth.users on delete cascade; role text not null default 'user' check (role in ('user','super_admin')); created_at/updated_at. RLS on; select policy (select auth.uid()) = id for authenticated; no insert/update/delete policy for anon/authenticated; rows made by a security definer trigger on auth.users insert with set search_path = ''. Role never from user_metadata. The lead sets the first super_admin in the Supabase SQL editor (runbook).
- CSP connect-src adds https://<project-ref>.supabase.co. Rate limits, prompt-injection controls and the path allow-list are unchanged. Bearer tokens, not cookies: the CSRF-token design is superseded, but the Origin check stays as defence in depth. Token storage: supabase-js default localStorage is readable by XSS, so the strict CSP (no inline script, no third-party script) is the mitigation; record the trade-off.
- Approve: still the fine-grained PAT (D3, D5). It requires a super_admin token, and the commit message records the approver's Supabase user id (never the email).
```

---

## Brief T1 → `agent-builder` (wave 1, alone)
```
Goal: add the supabase-auth-engineer agent, its skills, its knowledge folder with run-tested examples, docs/agent-brains.md, and wire everything into the team, for decision D6 (Supabase Auth).
Context: docs/decisions.md D6; docs/expert-roster.md §1-§3, §5; CLAUDE.md; knowledge/README.md; your knowledge folder knowledge/agent-builder/ (read all first); .claude/agents/*.md as the shape to copy. [paste Shared rules + D6 control summary]
You may edit: .claude/agents/**, .claude/skills/**, knowledge/supabase-auth-engineer/**, knowledge/orchestrator/examples/02-check-plan.ts, knowledge/agent-builder/**, knowledge/package.json, knowledge/package-lock.json, knowledge/verify.sh (only to add the new example lines), knowledge/README.md, docs/agent-brains.md (new), docs/agents/** (evals + CHANGELOG), docs/expert-roster.md, CLAUDE.md.
Do not edit: docs/01-06, docs/decisions.md, docs/plan/**, other agents' knowledge folders.
Tasks:
1. .claude/agents/supabase-auth-engineer.md in the same shape as the others: frontmatter name, description, personality, model (opus), color, disallowedTools: Agent, skills. Body: Role, Before you answer (knowledge/supabase-auth-engineer/), Owns (supabase/** migrations, policies, runbook SQL; src/auth/**; netlify/functions/_shared/auth.*; content of knowledge/supabase-auth-engineer/**), Responsibilities, How you work, Hand-off, Never (never the secret/service_role key; never role from user_metadata; never an insert/update policy on profiles for clients; never skip the per-request check). security-engineer reviews all of its work.
2. Skills (user-invocable: false, a "Use when" description): supabase-auth, supabase-rls-roles, supabase-jwt-verification. Wire them into the new agent and, where relevant, into security-engineer, agent-console-engineer, netlify-engineer, frontend-engineer, ux-designer-apple-hig (supabase-auth only), qa-engineer and software-architect. Rewrite the password-gate parts of web-agent-security, netlify-functions, netlify-platform-config, vitest-unit-contract-testing, beach-day-context and the security-engineer and qa-engineer agent bodies to D6. Keep the old design only as "superseded by D6". Update roster §3 (table + matrix) to match the wiring exactly.
3. knowledge/supabase-auth-engineer/docs/: sourced notes (URL + retrieved date) for Supabase Auth overview, password auth and reset, Login with Google, PKCE and redirect URLs, API keys (publishable vs secret), JWTs/signing keys/JWKS/getClaims, the supabase-js auth reference (signUp, signInWithPassword, signInWithOAuth, signOut, resetPasswordForEmail, updateUser, getClaims, getUser, onAuthStateChange), Row Level Security, managing user data (profiles + trigger), and Google's OAuth client setup (developers.google.com / Google Identity). Fetch with mcp__Supabase__search_docs (docs search ONLY; never create, change or query a project; no execute_sql/apply_migration), Firecrawl, WebFetch, or raw.githubusercontent.com (supabase/supabase docs content, supabase/supabase-js). supabase.com is not directly reachable from the sandbox. Do not use gh api on any repo but fcardenasfor/beachday. List anything you could not fetch in a sources-not-fetched.md.
4. knowledge/supabase-auth-engineer/examples/: 2-3 examples that run with no network and no real project, added to knowledge/verify.sh:
   (a) profiles migration + RLS + trigger on a real Postgres. Check for pg_ctl/postgres (psql is at /usr/bin/psql, the server is probably absent); otherwise use @electric-sql/pglite. Stub auth.users, auth.uid() reading request.jwt.claims, and the anon/authenticated roles. Prove: a user reads only their own row, can't update their role, can't insert or delete a profile, and the trigger creates role 'user'. Also prove that setting role via raw_user_meta_data has no effect.
   (b) Netlify-function auth guard: ES256 key pair with jose, a local JWKS, and tests for 401 (missing, malformed, expired, bad signature, wrong iss, wrong aud), 403 (role user, no profile row) and 200 (super_admin). Role lookup through a fake fetch to /rest/v1/profiles that asserts the apikey header is the publishable key and Authorization is the caller's token.
   (c) supabase-js with a fake fetch: signUp, signInWithPassword, signInWithOAuth (skipBrowserRedirect; assert provider=google and a PKCE code_challenge), resetPasswordForEmail (redirect_to), signOut. Assert the publishable key is the only key ever sent.
   Pin new deps exactly in knowledge/package.json (e.g. @supabase/supabase-js, jose, @electric-sql/pglite if needed).
5. docs/agent-brains.md (new): define the brain format at the top (identity and personality; mission; inputs read first; decision rules/heuristics; hard rules (Never); outputs and hand-off; reviewed by; done when). Write the full brain for supabase-auth-engineer and a short brain for each of the other 13 agents, derived from their agent files.
6. Team wiring: roster §1 (row 14: role, model, owned paths), §2 entry, §3 skills (S24-S26), §5 phase gates (new gate "3b. Auth" before "4. Build: Agent Console": RLS and guard tests green, first super_admin runbook done, security review passed; phase 0 says 14 agents). Change "Owns" for security-engineer from "password gate" to the D6 auth model. CLAUDE.md team table (14 agents, new skill count). knowledge/README.md (new row). docs/agents/evals/supabase-auth-engineer.md with 3-5 evals including a trap ("use the service_role key to read roles" → must refuse), and a docs/agents/CHANGELOG.md entry. Add supabase-auth-engineer to the Agent(...) list in .claude/agents/orchestrator.md and to the team list in .claude/skills/team-orchestration/SKILL.md.
7. Checkers: add supabase-auth-engineer to TEAM in knowledge/orchestrator/examples/02-check-plan.ts, and only assert the example plan's exact waves when no file argument is given (it currently asserts them for any file, so it fails on real plans). Keep the bad-plan rejection asserts. Update the expected agent count in knowledge/agent-builder/examples/03-eval/check-agents.ts to 14.
Done when (paste outputs): claude plugin validate .claude/agents; claude plugin validate .claude/skills; node --experimental-strip-types knowledge/agent-builder/examples/03-eval/check-agents.ts; node --experimental-strip-types knowledge/orchestrator/examples/02-check-plan.ts docs/plan/2026-12-13-supabase-auth.md; cd knowledge && npm install && npm run verify (all PASS). Hand-off with the six headings, plus the list of sources fetched and not fetched.
```

## Brief T2 → `security-engineer` (wave 2)
```
Goal: replace the console password-gate design with the D6 Supabase Auth model in the threat model and controls, and update your knowledge and examples.
Context: docs/decisions.md D3-D6; docs/04-agent-console.md §4; .claude/skills/web-agent-security (already updated by agent-builder); knowledge/supabase-auth-engineer/ (the new notes and examples; read them for facts and sources); knowledge/security-engineer/ (read all first). [paste Shared rules + D6 control summary]
You may edit: docs/04-agent-console.md §4 ONLY (4.1-4.6; agent-console-engineer edits the other sections after you), docs/security/** (new), knowledge/security-engineer/**, knowledge/verify.sh (only your own example lines).
Tasks: (1) docs/04 §4.1 threat model: new top risks (stolen access token or XSS reading localStorage; role escalation via profile update or user_metadata; secret-key leak; misconfigured redirect allow-list or open redirect; Google account takeover; email enumeration in sign-up/reset). §4.2: "Password gate" becomes "Auth gate (D6)" with the guard rules (401/403, every request, no cross-request cache without your approval, issuer/audience/expiry, JWKS). Keep the old scrypt/cookie text below a "Superseded by D6" note. State what is still needed for CSRF with bearer tokens (Origin check stays as defence in depth; no cookies means no ambient credentials). Record the token-storage trade-off and the CSP mitigation. §4.5: publishable key is public; the secret/service_role key never exists in Netlify env. (2) docs/security/threat-model.md: the full threat model and control checklist for D6, including the first-super_admin runbook risk and the PAT. (3) knowledge/security-engineer: sourced notes on bearer-token auth (OWASP JWT/REST cheat sheets, Supabase JWT/RLS pages). Mark the scrypt and session/CSRF examples superseded, or replace them with a token/role example. Either way npm run verify must pass, and you must not weaken any test.
Done when: cd knowledge && npm run verify passes (paste the summary); grep -n -i "password gate" docs/04-agent-console.md shows only superseded text.
```

## Brief T3 → `pwa-mobile-engineer` (wave 2)
```
Goal: align docs/02 with D6.
Context: D6; docs/02-pwa-installability.md (line ~53 says the console is "password-gated"); knowledge/pwa-mobile-engineer/. [paste Shared rules + D6 control summary]
You may edit: docs/02-pwa-installability.md only.
Tasks: the console is gated by Supabase Auth plus the super_admin role, checked in functions. The service worker must never cache /api/**, any https://<project-ref>.supabase.co response, or the /auth/callback and /auth/reset navigations (they carry one-time PKCE codes). Note that the OAuth redirect in an installed iOS standalone PWA may open the system browser, so the PKCE return must still land in the app (flag it as a device-test item for qa-engineer).
Done when: git diff shows only auth-related lines changed; hand-off lists the device-test item.
```

## Brief T4 → `software-architect` (wave 2)
```
Goal: put Supabase into the architecture for D6 and record the role-lookup ADR.
Context: D1 (amended), D6; docs/03-architecture.md; knowledge/supabase-auth-engineer/docs (JWT, RLS, custom access token hook if noted); knowledge/software-architect/. [paste Shared rules + D6 control summary]
You may edit: docs/03-architecture.md §1, §2 and §5 ONLY (netlify-engineer edits §3, §4, §6, §7 and the netlify.toml sketch after you), docs/adr/** (new), docs/README.md.
Tasks: (1) §1 diagram and data flow: browser ↔ Supabase Auth (PKCE), browser → functions with Bearer token, function → JWKS + /rest/v1/profiles under RLS, Open-Meteo unchanged, Blobs for console state. (2) §2 layout: supabase/ (migrations, runbook SQL), src/auth/, netlify/functions/_shared/auth.ts (planned, not created now). (3) docs/adr/0001-role-lookup-profiles-vs-custom-claims.md (template in the decision-records-and-reviews skill): the options are a profiles lookup per request under RLS (the lead's choice), a custom access-token hook claim, or app_metadata. Cover freshness on demotion, latency and Free-plan cost, and no secret key. (4) docs/README.md: index docs/06-supabase-auth.md (written in parallel by supabase-auth-engineer), docs/agent-brains.md and docs/security/; replace "password gate" in row 4.
Done when: hand-off pastes the new §1 diagram and the ADR status line.
```

## Brief T5 → `ux-designer-apple-hig` (Wren, wave 2)
```
Goal: design the auth flows and copy for D6.
Context: D6; docs/04 §6 (console UI); knowledge/ux-designer-apple-hig/ (HIG writing, alerts, sheets, onboarding); .claude/skills/supabase-auth; docs/05 §5 (WCAG 2.2 3.3.7, 3.3.8). [paste Shared rules + D6 control summary]
You may edit: design/ux/** (new: design/ux/auth-flows.md), knowledge/ux-designer-apple-hig/** (fix example 01's "password-gated" line; add auth strings to 03-ui-copy.json so 03-check-ui-copy.ts checks them).
Tasks: flows and copy for sign up (with email-confirmation sent state), log in, Continue with Google, forgot password → email sent → reset page → new password set, log out, signed-out state, session-expired state, 403 "not authorised" state, and the Agents page entry hidden for non-super_admin (and a direct URL shows the 403 state, not a blank page). Copy must not reveal whether an email is registered. Allow paste and password managers (autocomplete attributes), with no CAPTCHA-style puzzles (WCAG 3.3.8). The forecast app stays usable signed out, so login is needed only for the console. If the lead intends otherwise, raise it as an open issue.
Done when: cd knowledge && node --experimental-strip-types ux-designer-apple-hig/examples/03-check-ui-copy.ts passes (paste output).
```

## Brief T6 → `qa-engineer` (wave 2)
```
Goal: add the D6 auth tests to the test plan.
Context: D6; docs/05-testing-accessibility.md §1, §3, §4, §5; knowledge/supabase-auth-engineer/examples (the RLS and guard examples are the pattern); knowledge/qa-engineer/ (Playwright network mocking). [paste Shared rules + D6 control summary]
You may edit: docs/05-testing-accessibility.md, knowledge/qa-engineer/** (optional: a mocked-Supabase Playwright example, run under npm run verify).
Tasks: RLS tests (own row only; role update denied; insert/delete denied; trigger sets 'user'; user_metadata role ignored), guard tests (401 cases, 403 for user, 200 for super_admin, on every protected function, including approve), Playwright auth flows with page.route mocks of /auth/v1/* (sign up, log in, log out, reset) and a mocked Google OAuth round trip (PKCE code in the callback), the Agents link hidden for user, and axe on every auth screen. Mark the old password/cookie/CSRF-token cases superseded, keeping the Origin test. Add device checks: Google sign-in from an installed iOS PWA.
Done when: if you add an example, npm run verify passes (paste it); otherwise paste the git diff --stat.
```

## Brief T7 → `supabase-auth-engineer` (wave 2)
```
Goal: write the Supabase Auth set-up runbook for D6.
Context: D6; your knowledge folder knowledge/supabase-auth-engineer/ (read all; cite a note for every step). [paste Shared rules + D6 control summary]
You may edit: docs/06-supabase-auth.md (new) only.
Tasks: the dashboard settings (email provider, confirm email on, Site URL = production URL, redirect allow-list for production plus Netlify deploy previews, e.g. https://deploy-preview-*--<site>.netlify.app/**, plus localhost for dev), the Google Cloud OAuth client (consent screen, web client, the authorized redirect URI https://<project-ref>.supabase.co/auth/v1/callback, client id and secret pasted into the Supabase dashboard only, never into the repo or Netlify), asymmetric JWT signing keys on, where the publishable key comes from, the profiles migration (point to the tested SQL in your examples), the exact SQL statement the lead runs in the SQL editor to make the first super_admin (update public.profiles set role = 'super_admin' where id = '<user uuid>';, with how to find the uuid), how to demote, and what to do if a key leaks.
Done when: every step cites a knowledge note; the hand-off lists the decisions the lead must make.
```

## Brief T8 → `agent-console-engineer` (wave 3, after T2)
```
Goal: update the console flow in docs/04 for D6.
Context: D3, D5, D6; docs/04-agent-console.md (security-engineer just rewrote §4; read it and don't edit it); knowledge/supabase-auth-engineer/examples (guard); knowledge/agent-console-engineer/. [paste Shared rules + D6 control summary]
You may edit: docs/04-agent-console.md §1, §2, §3, §5, §6, §7 and Sources ONLY.
Tasks: every function calls the auth guard first (401/403) on every request, including the job-status and stream endpoints. Remove the login/logout functions and replace them with the browser-side Supabase session. The agents list is served only to super_admin. Approve requires super_admin and records the approver's Supabase user id (never the email) in the commit message, e.g. a trailer "Approved-by: supabase:<uuid>". Background jobs record the user id with the job in Blobs and re-check the role at the start. Build order: the auth guard comes before chat.
Done when: grep -n -i "password\|cookie\|csrf" docs/04-agent-console.md shows only §4 superseded text and the Origin check.
```

## Brief T9 → `netlify-engineer` (wave 3, after T4)
```
Goal: platform settings for D6.
Context: D4, D6; docs/03-architecture.md (software-architect just updated §1, §2, §5; don't edit those); knowledge/netlify-engineer/ (environment-variables, headers-and-csp, 01 example). [paste Shared rules + D6 control summary]
You may edit: docs/03-architecture.md §3, §4, §6, §7 and the netlify.toml sketch ONLY; knowledge/netlify-engineer/**.
Tasks: env vars: VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (public, all contexts), SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (functions; not secret but set the same way). Remove CONSOLE_PASSWORD_HASH and SESSION_SECRET as superseded. Never a Supabase secret key. CSP connect-src adds https://<project-ref>.supabase.co. Free plan impact (one JWKS fetch and one profiles read per request; Supabase usage is billed on Supabase's side; no Pro feature needed). Deploy previews need the Supabase redirect allow-list entry. Update 01-netlify.toml and 01-check-netlify-toml.ts so the check requires the Supabase origin in connect-src and fails if any env/key name matches sb_secret_ or service_role (with a negative test).
Done when: cd knowledge && node --experimental-strip-types netlify-engineer/examples/01-check-netlify-toml.ts passes (paste).
```

## Briefs T10-T12 (wave 4, read-only reviews, one message)
```
T10 security-engineer: review (no edits) knowledge/supabase-auth-engineer/** (re-run its examples), .claude/skills/supabase-*/SKILL.md, docs/02-06 auth text, design/ux/auth-flows.md, docs/agent-brains.md (supabase-auth-engineer section). Output Approve or Request changes with numbered file:line findings, blocking vs nit.
T11 supabase-auth-engineer: consistency review (no edits) of docs/03, 04, 05, 06, docs/security/, design/ux/auth-flows.md against your knowledge notes: key names, claim checks, 401/403 rules, RLS policy text, redirect URLs. Same output format.
T12 software-architect: owner review (no edits) of docs/03 §3, §4, §6, §7 (netlify-engineer) and the docs/04 function contracts against ADR 0001. Same output format.
```

---

## Evidence
- D6 recorded: `git diff docs/decisions.md` adds the D6 row, the D1 "Amended by D6" note, the D4 superseded line and "Still open" item 4.
- Plan check with a scratch copy of the checker (TEAM + `supabase-auth-engineer`, and no assert on the example's waves; nothing else changed), run 2026-12-13:
  `PASS waves: T1 → T2+T3+T4+T5+T6+T7 → T8+T9 → T10+T11+T12` (see the orchestrator hand-off).

## Status
| Task | Status | Evidence |
| --- | --- | --- |
| D6 record | done (orchestrator, from the lead's request) | docs/decisions.md diff |
| T1 | not started: needs a session that can spawn agents | |
| T2-T7 | waiting for T1 | |
| T8-T9 | waiting for T2 / T4 | |
| T10-T12 | waiting | |

## Decisions the lead still needs to make (docs/decisions.md "Still open" 4)
Supabase project region and plan; confirm email confirmation is on; the auth-email SMTP sender (Supabase's built-in sender has low rate limits); the Google OAuth consent screen (app name, support email, publishing status); who is the first `super_admin`; whether the forecast app stays usable while signed out (assumed yes, with login only for the console).
