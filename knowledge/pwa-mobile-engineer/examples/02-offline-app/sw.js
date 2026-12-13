// Beach Day service worker (demo). Strategies from web.dev "Serving" and MDN "Using Service Workers":
//   app shell -> precached at install, stale-while-revalidate
//   forecast  -> network first with timeout, fall back to cache (marked with x-sw-cache: hit)
//   /api/*    -> network only, never cached
const VERSION = "v1";
const SHELL = `beachday-shell-${VERSION}`;
const DATA = `beachday-data-${VERSION}`;
const SHELL_URLS = ["/", "/index.html", "/app.js", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_URLS))); // atomic: all or nothing
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL, DATA]);
    for (const key of await caches.keys()) if (key.startsWith("beachday-") && !keep.has(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

async function networkFirst(event) {
  const cache = await caches.open(DATA);
  try {
    const res = await withTimeout(fetch(event.request), 4000);
    if (res.ok) event.waitUntil(cache.put(event.request, res.clone())); // clone: bodies are read once
    return res;
  } catch {
    const hit = await cache.match(event.request);
    if (!hit) return new Response(JSON.stringify({ error: "offline" }), { status: 503, headers: { "content-type": "application/json" } });
    const headers = new Headers(hit.headers); headers.set("x-sw-cache", "hit");
    return new Response(await hit.blob(), { status: hit.status, headers });
  }
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(SHELL);
  const cached = await cache.match(event.request);
  const refresh = fetch(event.request).then((res) => { if (res.ok) cache.put(event.request, res.clone()); return res; }).catch(() => undefined);
  event.waitUntil(refresh);
  return cached ?? (await refresh) ?? new Response("Offline", { status: 503 });
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;
  if (url.pathname.startsWith("/api/")) return; // network only: never cache the Agent Console
  if (url.pathname === "/forecast.json") return event.respondWith(networkFirst(event));
  if (url.origin === self.location.origin) return event.respondWith(staleWhileRevalidate(event));
});
