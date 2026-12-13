// Example 2: prove the service worker in a real Chromium. Run: node 02-offline.e2e.mjs
// A tiny local server stands in for Netlify, and /forecast.json stands in for Open-Meteo.
// Checks: SW installs and controls the page; offline reload still renders the shell;
// the forecast comes from cache and says so; /api/* is never cached.
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const root = new URL("./02-offline-app/", import.meta.url);
const types = { ".html": "text/html", ".js": "text/javascript", ".webmanifest": "application/manifest+json" };
let apiHits = 0;
const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  if (pathname === "/forecast.json") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ beach: "South Beach", verdict: "Good" })); }
  if (pathname.startsWith("/api/")) { apiHits++; res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); return res.end("{}"); }
  const file = pathname === "/" ? "index.html" : pathname.slice(1);
  try {
    const body = await readFile(new URL(file, root));
    res.writeHead(200, { "content-type": types[file.slice(file.lastIndexOf("."))] ?? "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0, "127.0.0.1"); // localhost counts as a secure context for service workers
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base + "/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // the first document isn't controlled; a reload is (MDN lifecycle)
  assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), true, "page is controlled");
  await assert.doesNotReject(page.getByRole("status").filter({ hasText: "Good at South Beach" }).waitFor());

  await page.evaluate(() => fetch("/api/chat").then((r) => r.text())); // online API call
  const apiInAnyCache = await page.evaluate(async () => { for (const k of await caches.keys()) if (await (await caches.open(k)).match("/api/chat")) return true; return false; });
  assert.equal(apiInAnyCache, false, "/api/* must never be cached");

  await context.setOffline(true);
  await page.reload();
  const text = await page.getByRole("status").textContent();
  assert.match(text, /Good at South Beach — offline, showing saved forecast/);
  const keys = await page.evaluate(() => caches.keys());
  assert.deepEqual(keys.sort(), ["beachday-data-v1", "beachday-shell-v1"]);
  console.log("offline status text:", text);
  console.log("caches:", keys.join(", "), "| /api hits that reached the server:", apiHits);
  console.log("02-offline.e2e: all checks passed");
} finally {
  await browser.close();
  server.close();
}
