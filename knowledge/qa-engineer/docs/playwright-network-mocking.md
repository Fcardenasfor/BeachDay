# Playwright network mocking and offline

Sources (retrieved 2026-12-13 from microsoft/playwright docs/src):
- https://playwright.dev/docs/mock
- https://playwright.dev/docs/network
- https://playwright.dev/docs/emulation (the "Offline" section)

## Mocking (copied pattern)
```ts
await page.route('*/**/api/v1/fruits', async route => {
  const json = [{ name: 'Strawberry', id: 21 }];
  await route.fulfill({ json });
});
```
- "the API was never called, it was however fulfilled with the mock data."
- To modify a real response, call `const response = await route.fetch();` and then `route.fulfill({ response, json })`.
- Routes can be set on `page` or `context`. Context routes also see service-worker requests (see the next note).
- HAR replay is available with `page.routeFromHAR()` for recorded traffic.

## Offline
- `use: { offline: true }` in config, or `context.setOffline(true)` at runtime: "Emulate the network being offline."

## Beach Day rules
- E2E tests never hit real Open-Meteo, Claude or GitHub. Mock `https://api.open-meteo.com/**` and `https://marine-api.open-meteo.com/**` with the **recorded fixtures** from `knowledge/open-meteo-integration/examples/fixtures/`, and mock `/api/**` for the console.
- Test the error paths as well: Open-Meteo `400 {error:true, reason}`, a timeout (a route that never fulfils), and marine `null` arrays.

## Mocking Supabase Auth (D6), proven in `examples/03-auth-e2e/`
- Route the whole project origin: `page.route('https://<project-ref>.supabase.co/**', ...)`. The page runs the real supabase-js browser bundle; only HTTP is faked.
- supabase-js sends `apikey`, `Authorization` and `content-type` cross-origin, so the browser sends a CORS preflight. Answer `OPTIONS` with 204 and echo `access-control-request-headers`, and add `access-control-allow-origin` to every fulfilled response, or every call fails in the browser.
- Google round trip: fulfil `/auth/v1/authorize**` with `status: 302` and `location: <redirect_to>?code=<test code>`. Then the PKCE exchange is `POST /auth/v1/token?grant_type=pkce` with `auth_code` and `code_verifier`; `sha256(code_verifier)` in base64url equals the authorize URL's `code_challenge`.
- Email links (confirmation, reset) are simulated by `page.goto('/auth/callback?code=...')` and `'/auth/reset?code=...'`.
- Clear `localStorage` between steps in one test when a step needs a signed-out browser.
- The UMD bundle declares a global named `supabase`; do not `const supabase = ...` in a classic script (SyntaxError).
- Not covered by Chromium emulation: the installed iOS standalone PWA return from Google (separate storage from Safari). That stays a real-device check (`docs/05-testing-accessibility.md` A1).
