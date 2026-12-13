// SUPERSEDED by D6 (2026-12-13): do NOT build the bd_session cookie and the CSRF-token header. Supabase Auth replaced the console
// password gate. Kept, still run by verify.sh, only as history of the old design. Current examples:
// ../04-jwks-cache-and-role.test.ts, ../05-redirect-allowlist.test.ts, and
// knowledge/supabase-auth-engineer/examples/02-auth-guard/. Design: docs/security/threat-model.md.
// Example 2: signed, stateless session cookie (__Host-, Secure, HttpOnly, SameSite=Strict) with
// idle and absolute timeouts, plus the layered CSRF check from the OWASP CSRF cheat sheet.
// Run (from examples/superseded): node --experimental-strip-types --test 02-session-and-csrf.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const IDLE_MS = 30 * 60_000, ABSOLUTE_MS = 8 * 3_600_000;
const COOKIE = "__Host-bd_session";
interface Session { sid: string; iat: number; last: number }

const sign = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");

export function issueSession(secret: string, now: number, prev?: Session): string {
  const s: Session = prev ? { ...prev, last: now } : { sid: randomBytes(20).toString("base64url"), iat: now, last: now }; // 160-bit sid
  const payload = Buffer.from(JSON.stringify(s)).toString("base64url");
  const value = `${payload}.${sign(payload, secret)}`;
  return `${COOKIE}=${value}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=${IDLE_MS / 1000}`;
}

export function readSession(cookieHeader: string | null, secret: string, now: number): Session | null {
  const m = cookieHeader?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [payload, mac] = m[1]!.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload, secret)), got = Buffer.from(mac);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  let s: Session;
  try { s = JSON.parse(Buffer.from(payload, "base64url").toString()); } catch { return null; }
  if (now - s.last > IDLE_MS || now - s.iat > ABSOLUTE_MS) return null; // idle + absolute timeout
  return s;
}

/** Layered CSRF check for state-changing requests (OWASP: Fetch Metadata, Origin fallback, custom header). */
export function csrfOk(req: Request, siteOrigin: string): boolean {
  if (req.method !== "POST") return false;
  const sfs = req.headers.get("sec-fetch-site");
  if (sfs !== null) { if (sfs !== "same-origin") return false; }
  else if (req.headers.get("origin") !== siteOrigin) return false;
  return req.headers.get("x-beach-day") === "1";
}

const SECRET = randomBytes(32).toString("base64url"), T0 = Date.UTC(2026, 11, 13, 15);
const cookieOf = (setCookie: string) => setCookie.split(";")[0]!;

test("cookie has the attributes OWASP requires", () => {
  const sc = issueSession(SECRET, T0);
  for (const attr of ["Secure", "HttpOnly", "SameSite=Strict", "Path=/"]) assert.ok(sc.includes(attr), attr);
  assert.ok(sc.startsWith("__Host-") && !/Domain=/i.test(sc));
});

test("valid session reads back; tampering and wrong secret fail", () => {
  const c = cookieOf(issueSession(SECRET, T0));
  assert.ok(readSession(c, SECRET, T0 + 60_000));
  const [name, val] = c.split("=");
  const forged = Buffer.from(JSON.stringify({ sid: "x", iat: T0, last: T0 })).toString("base64url");
  assert.equal(readSession(`${name}=${forged}.${val!.split(".")[1]}`, SECRET, T0), null);
  assert.equal(readSession(c, "other-secret", T0), null);
});

test("idle timeout (30 min) and absolute timeout (8 h)", () => {
  const c = cookieOf(issueSession(SECRET, T0));
  assert.equal(readSession(c, SECRET, T0 + IDLE_MS + 1), null);
  // Sliding renewal keeps it alive...
  let s = readSession(c, SECRET, T0)!, cur = c;
  for (let t = T0; t < T0 + ABSOLUTE_MS - IDLE_MS; t += 20 * 60_000) { cur = cookieOf(issueSession(SECRET, t, s)); s = readSession(cur, SECRET, t + 1)!; assert.ok(s); }
  // ...but never past the absolute limit.
  const late = T0 + ABSOLUTE_MS + 1;
  assert.equal(readSession(cookieOf(issueSession(SECRET, late - 1000, s)), SECRET, late), null);
});

test("CSRF: same-origin fetch passes; cross-site, missing header, GET and bad Origin fail", () => {
  const O = "https://beachday.netlify.app";
  const mk = (h: Record<string, string>, method = "POST") => new Request(`${O}/api/approve`, { method, headers: h });
  assert.equal(csrfOk(mk({ "sec-fetch-site": "same-origin", "x-beach-day": "1" }), O), true);
  assert.equal(csrfOk(mk({ "sec-fetch-site": "cross-site", "x-beach-day": "1" }), O), false);
  assert.equal(csrfOk(mk({ "sec-fetch-site": "same-site", "x-beach-day": "1" }), O), false); // a sibling subdomain isn't us
  assert.equal(csrfOk(mk({ "sec-fetch-site": "same-origin" }), O), false);
  assert.equal(csrfOk(mk({ origin: O, "x-beach-day": "1" }), O), true);              // legacy browser: Origin fallback
  assert.equal(csrfOk(mk({ origin: "https://evil.example", "x-beach-day": "1" }), O), false);
  assert.equal(csrfOk(mk({ "x-beach-day": "1" }), O), false);                         // no metadata, no Origin
  assert.equal(csrfOk(mk({ "sec-fetch-site": "same-origin", "x-beach-day": "1" }, "GET"), O), false);
});
