// Example 3: D6 auth flows in Playwright with Supabase fully mocked via page.route (no real project, no network).
// The page runs the REAL supabase-js browser bundle (PKCE); only the HTTP answers are faked.
// Covers: sign up, wrong then right password, role user (no Agents link, 403) vs super_admin (200), Google PKCE round trip
// (code_challenge S256 -> callback ?code= -> code_verifier matches), reset, log out (scope=local), publishable key only, axe light + dark.
// Run (from knowledge/qa-engineer/examples/03-auth-e2e): npx playwright test --trace off
import { test, expect, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createHash } from "node:crypto";

const SB = "https://example-ref.supabase.co";
const PUBLISHABLE = "sb_publishable_TESTONLY0000000000";
const ACCESS = "eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEiLCJhdWQiOiJhdXRoZW50aWNhdGVkIiwicm9sZSI6ImF1dGhlbnRpY2F0ZWQiLCJleHAiOjQxMDI0NDQ4MDB9.c2ln";
const REFRESH = "refresh-TESTONLY";
const USER = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "user-a@example.test",
  app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-12-13T00:00:00Z" };
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

type Seen = { method: string; url: URL; headers: Record<string, string>; body: any };
const session = () => ({ access_token: ACCESS, token_type: "bearer", expires_in: 3600, expires_at: 4102444800, refresh_token: REFRESH, user: USER });

/** Mocks every Supabase endpoint the browser uses, plus our /api/agents guard (401 / 403 / 200 by Bearer token and role). */
async function mockBackend(page: Page, opts: { role: "user" | "super_admin"; goodPassword?: string } ) {
  const seen: Seen[] = [];
  const cors = (route: Route) => ({ "access-control-allow-origin": "*", "access-control-allow-headers": route.request().headers()["access-control-request-headers"] ?? "*", "access-control-allow-methods": "GET,POST,PUT,OPTIONS" });
  await page.route(`${SB}/**`, async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors(route) });
    const text = req.postData();
    seen.push({ method: req.method(), url, headers: req.headers(), body: text ? JSON.parse(text) : undefined });
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers: cors(route), contentType: "application/json", json: body });
    const p = url.pathname;
    if (p === "/auth/v1/signup") return json({ ...USER, confirmation_sent_at: "2026-12-13T00:00:00Z" });                   // confirmation on: no session
    if (p === "/auth/v1/token" && url.searchParams.get("grant_type") === "password")
      return JSON.parse(text!).password === (opts.goodPassword ?? "correct horse battery staple") ? json(session()) : json({ error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
    if (p === "/auth/v1/token" && url.searchParams.get("grant_type") === "pkce") return json(session());                    // code exchange (Google and reset)
    if (p === "/auth/v1/recover") return json({});
    if (p === "/auth/v1/user") return json(USER);
    if (p === "/auth/v1/logout") return route.fulfill({ status: 204, headers: cors(route) });
    if (p === "/rest/v1/profiles") return json([{ role: opts.role }]);                                                      // RLS: the caller's own row only
    return json({ msg: "unexpected " + p }, 404);
  });
  await page.route("**/api/agents", (route) => {
    const auth = route.request().headers()["authorization"];
    if (auth !== `Bearer ${ACCESS}`) return route.fulfill({ status: 401, json: { error: "unauthorized" } });
    if (opts.role !== "super_admin") return route.fulfill({ status: 403, json: { error: "forbidden" } });
    return route.fulfill({ json: [{ name: "qa-engineer" }, { name: "security-engineer" }] });
  });
  return seen;
}
const signInAs = async (page: Page, password = "correct horse battery staple") => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("user-a@example.test");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};
/** Only the project URL and the publishable key are ever used; a user access token may follow as Authorization. Never the refresh token to our functions. */
function assertKeysOnly(seen: Seen[]) {
  expect(seen.length).toBeGreaterThan(0);
  for (const s of seen) {
    expect(s.url.origin).toBe(SB);
    expect(s.headers["apikey"]).toBe(PUBLISHABLE);
    expect([undefined, `Bearer ${PUBLISHABLE}`, `Bearer ${ACCESS}`]).toContain(s.headers["authorization"]);
    expect(JSON.stringify([s.headers, s.url.search, s.body ?? ""])).not.toMatch(/sb_secret_|service_role/);
  }
}

test("sign up: confirmation email flow, PKCE challenge, redirect to /auth/callback, neutral copy", async ({ page }) => {
  const seen = await mockBackend(page, { role: "user" });
  await page.goto("/login");
  await page.getByLabel("Email").fill("user-a@example.test");
  await page.getByLabel("Password").fill("correct horse battery staple");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("If this address can be used");     // never says whether the address already has an account
  const c = seen.find((s) => s.url.pathname === "/auth/v1/signup")!;
  expect(c.url.searchParams.get("redirect_to")).toBe("http://127.0.0.1:4174/auth/callback");
  expect(c.body.code_challenge_method).toBe("s256");
  expect(page.url()).toContain("/login");                                                    // no session until the link is clicked
  assertKeysOnly(seen);
});

test("wrong password then right password; role user sees no Agents link and a plain 'no access' (403), not a login loop", async ({ page }) => {
  const seen = await mockBackend(page, { role: "user" });
  await signInAs(page, "wrong password");
  await expect(page.getByRole("status")).toHaveText("Email or password is incorrect.");
  await page.getByLabel("Password").fill("correct horse battery staple");                    // fill = paste: password managers and paste must work (WCAG 3.3.8)
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Agents" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("You don't have access to the Agent Console.");
  await expect(page.getByRole("link", { name: "Agents" })).toHaveCount(0);                   // hidden for role user (convenience only; the function is the control)
  expect(page.url()).toContain("/agents");
  assertKeysOnly(seen);
});

test("super_admin sees the Agents link and the agents list; the function got the ACCESS token, never the refresh token", async ({ page }) => {
  const seen = await mockBackend(page, { role: "super_admin" });
  const toFunction: string[] = [];
  page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/")) toFunction.push(JSON.stringify(r.headers())); });
  await signInAs(page);
  await expect(page.getByRole("listitem")).toHaveText(["qa-engineer", "security-engineer"]);
  await expect(page.getByRole("link", { name: "Agents" })).toBeVisible();
  expect(toFunction.length).toBeGreaterThan(0);
  for (const h of toFunction) { expect(h).toContain(`Bearer ${ACCESS}`); expect(h).not.toContain(REFRESH); }
  const profiles = seen.find((s) => s.url.pathname === "/rest/v1/profiles")!;
  expect(profiles.headers["authorization"]).toBe(`Bearer ${ACCESS}`);                       // role read under RLS with the caller's token
  assertKeysOnly(seen);
});

test("Google round trip (PKCE): authorize URL has provider=google + S256 challenge; callback ?code= is exchanged with the matching verifier", async ({ page }) => {
  const seen = await mockBackend(page, { role: "super_admin" });
  let authorize!: URL;
  await page.route(`${SB}/auth/v1/authorize**`, (route) => {                               // stands in for Supabase -> Google -> Supabase -> our /auth/callback
    authorize = new URL(route.request().url());
    return route.fulfill({ status: 302, headers: { location: `${authorize.searchParams.get("redirect_to")}?code=google-code-TESTONLY` } });
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "Agents" })).toBeVisible();
  expect(authorize.searchParams.get("provider")).toBe("google");
  expect(authorize.searchParams.get("redirect_to")).toBe("http://127.0.0.1:4174/auth/callback");
  expect(authorize.searchParams.get("code_challenge_method")).toBe("s256");
  const ex = seen.find((s) => s.url.pathname === "/auth/v1/token")!;
  expect(ex.url.searchParams.get("grant_type")).toBe("pkce");
  expect(ex.body.auth_code).toBe("google-code-TESTONLY");
  expect(createHash("sha256").update(ex.body.code_verifier).digest("base64url")).toBe(authorize.searchParams.get("code_challenge"));
  expect(page.url()).not.toContain("code=");                                                 // the code is removed from the address bar
  assertKeysOnly(seen);
});

test("callback with an expired or reused code shows a plain error with a way back (no session, no loop)", async ({ page }) => {
  await mockBackend(page, { role: "user" });
  await page.route(`${SB}/auth/v1/token**`, (route) => route.fulfill({ status: 400, headers: { "access-control-allow-origin": "*" }, json: { error_code: "flow_state_expired", msg: "expired" } }));
  await page.goto("/auth/callback?code=old-code");
  await expect(page.getByRole("heading", { name: "Sign-in didn't finish" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to sign in" })).toBeVisible();
});

test("forgot password then reset: /recover with redirect_to /auth/reset, then PUT /user with the access token", async ({ page }) => {
  const seen = await mockBackend(page, { role: "user" });
  await page.goto("/login");
  await page.getByLabel("Email").fill("user-a@example.test");
  await page.getByRole("button", { name: "Forgot password" }).click();
  await expect(page.getByRole("status")).toHaveText("If an account exists for that address, we sent a link.");
  expect(seen.find((s) => s.url.pathname === "/auth/v1/recover")!.url.searchParams.get("redirect_to")).toBe("http://127.0.0.1:4174/auth/reset");
  await page.goto("/auth/reset?code=reset-code-TESTONLY");                                  // the emailed link
  await page.getByLabel("New password").fill("a brand new passphrase");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("status")).toHaveText("Password saved.");
  const put = seen.find((s) => s.method === "PUT" && s.url.pathname === "/auth/v1/user")!;
  expect(put.headers["authorization"]).toBe(`Bearer ${ACCESS}`);
  assertKeysOnly(seen);
});

test("log out uses scope=local and clears the stored session", async ({ page }) => {
  const seen = await mockBackend(page, { role: "super_admin" });
  await signInAs(page);
  await expect(page.getByRole("heading", { name: "Agents" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(seen.find((s) => s.url.pathname === "/auth/v1/logout")!.url.searchParams.get("scope")).toBe("local");
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-") && !k.endsWith("code-verifier")))).toEqual([]);
});

test("signed out, /agents goes to the login page", async ({ page }) => {
  await mockBackend(page, { role: "super_admin" });
  await page.goto("/agents");
  await expect(page).toHaveURL(/\/login$/);
});

for (const scheme of ["light", "dark"] as const) {
  test(`axe: every auth screen has no WCAG 2.2 AA violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await mockBackend(page, { role: "user" });
    const scan = async (name: string) => {
      const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      expect.soft(r.violations, `${name} (${scheme})`).toEqual([]);
    };
    await page.goto("/login"); await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible(); await scan("login");
    await page.getByLabel("Email").fill("user-a@example.test");
    await page.getByRole("button", { name: "Forgot password" }).click(); await expect(page.getByRole("status")).not.toBeEmpty(); await scan("login with message");
    await page.goto("/auth/reset?code=reset-code-TESTONLY"); await expect(page.getByLabel("New password")).toBeVisible(); await scan("reset");
    await page.route(`${SB}/auth/v1/token**`, (route) => route.fulfill({ status: 400, headers: { "access-control-allow-origin": "*" }, json: { error_code: "flow_state_expired" } }));
    await page.evaluate(() => localStorage.clear());                                           // the reset step left a session; the callback error needs a signed-out browser
    await page.goto("/auth/callback?code=old"); await expect(page.getByRole("heading", { name: "Sign-in didn't finish" })).toBeVisible(); await scan("callback error");
    await page.unroute(`${SB}/auth/v1/token**`);
    await signInAs(page); await expect(page.getByRole("status")).toContainText("don't have access"); await scan("no access (role user)");
  });
}
