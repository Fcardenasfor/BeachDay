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
