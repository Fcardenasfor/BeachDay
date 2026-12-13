// Example 3: the cache policy from docs/time-zones-and-caching.md, as a pure, testable function.
// Run: node --experimental-strip-types 03-network-first-cache.ts
// What good looks like:
//   - Fresh cache (< 30 min) is used with no network call. Models update at most hourly.
//   - Otherwise try the network with a timeout, and fall back to stale cache.
//   - Error bodies ({error:true}) and non-OK responses are never cached.
//   - The caller gets fetchedAt so the UI can say "Updated N min ago".
import assert from "node:assert/strict";

export interface Entry { body: unknown; fetchedAt: number }
export interface Result { body: unknown; fetchedAt: number; source: "cache-fresh" | "network" | "cache-stale" }
type Fetcher = (url: string, signal: AbortSignal) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

const FRESH_MS = 30 * 60 * 1000;

export async function getForecast(
  url: string, cache: Map<string, Entry>, fetcher: Fetcher, now: () => number, timeoutMs = 4000,
): Promise<Result> {
  const hit = cache.get(url);
  if (hit && now() - hit.fetchedAt < FRESH_MS) return { ...hit, source: "cache-fresh" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetcher(url, ctrl.signal);
    const body = await res.json();
    if (!res.ok || (body as { error?: unknown })?.error === true) throw new Error("bad response");
    const entry = { body, fetchedAt: now() };
    cache.set(url, entry);
    return { ...entry, source: "network" };
  } catch (e) {
    if (hit) return { ...hit, source: "cache-stale" };
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// --- self-checks with a fake clock and fake network ---
let t = 1_000_000; const now = () => t;
const cache = new Map<string, Entry>();
let calls = 0;
const okFetch: Fetcher = async () => { calls++; return { ok: true, json: async () => ({ hourly: { time: [] } }) }; };
const errFetch: Fetcher = async () => { calls++; return { ok: false, json: async () => ({ error: true, reason: "x" }) }; };
const hangFetch: Fetcher = (_u, signal) => new Promise((_, rej) => signal.addEventListener("abort", () => rej(new Error("timeout"))));
const URL1 = "https://api.open-meteo.com/v1/forecast?latitude=25.78";

assert.equal((await getForecast(URL1, cache, okFetch, now)).source, "network");
t += 10 * 60 * 1000; // 10 min later
assert.equal((await getForecast(URL1, cache, okFetch, now)).source, "cache-fresh");
assert.equal(calls, 1, "no network call while fresh");
t += 40 * 60 * 1000; // now 50 min old
const stale = await getForecast(URL1, cache, errFetch, now);
assert.equal(stale.source, "cache-stale"); // error response not cached, stale shown
assert.equal(stale.fetchedAt, 1_000_000); // UI shows the true age
assert.equal((await getForecast(URL1, cache, hangFetch, now, 50)).source, "cache-stale"); // timeout fallback
await assert.rejects(getForecast("https://other", new Map(), errFetch, now)); // no cache: surface the error

console.log("03-network-first-cache: all checks passed");
