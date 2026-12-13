// SUPERSEDED by D6 (2026-12-13): do NOT build the scrypt console password (CONSOLE_PASSWORD_HASH). Supabase Auth replaced the console
// password gate. Kept, still run by verify.sh, only as history of the old design. Current examples:
// ../04-jwks-cache-and-role.test.ts, ../05-redirect-allowlist.test.ts, and
// knowledge/supabase-auth-engineer/examples/02-auth-guard/. Design: docs/security/threat-model.md.
// Example 1: hash and verify the console password with scrypt at OWASP's minimum parameters.
// Run (from examples/superseded): node --experimental-strip-types --test 01-password-hash.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

const scrypt = (pw: string, salt: Buffer, len: number, opts: ScryptOptions) =>
  new Promise<Buffer>((res, rej) => scryptCb(pw, salt, len, opts, (e, k) => (e ? rej(e) : res(k))));

const N = 2 ** 17, r = 8, p = 1, KEYLEN = 32;      // OWASP: N=2^17, r=8 (1024-byte blocks), p=1
const maxmem = 256 * 1024 * 1024;                   // 128*N*r = 128 MiB > Node's 32 MiB default

/** Format: scrypt$N$r$p$salt$hash (base64url). Put the output in the CONSOLE_PASSWORD_HASH env var. */
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw.normalize("NFKC"), salt, KEYLEN, { N, r, p, maxmem });
  return ["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, n, rr, pp, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64url");
  const key = await scrypt(pw.normalize("NFKC"), Buffer.from(saltB64, "base64url"), expected.length,
    { N: Number(n), r: Number(rr), p: Number(pp), maxmem });
  return key.length === expected.length && timingSafeEqual(key, expected); // constant-time compare
}

test("hash then verify; wrong password fails", async () => {
  const stored = await hashPassword("correct horse battery staple");
  assert.match(stored, /^scrypt\$131072\$8\$1\$[\w-]{22}\$[\w-]{43}$/);
  assert.equal(await verifyPassword("correct horse battery staple", stored), true);
  assert.equal(await verifyPassword("correct horse battery stapl", stored), false);
});

test("same password, different salt, different hash", async () => {
  assert.notEqual(await hashPassword("x"), await hashPassword("x"));
});

test("malformed stored values are rejected, not thrown", async () => {
  assert.equal(await verifyPassword("x", "plaintext-password"), false);
  assert.equal(await verifyPassword("x", "bcrypt$10$abc"), false);
});

test("one verification costs real work (> 50 ms) so online guessing is slow", async () => {
  const stored = await hashPassword("pw");
  const t0 = performance.now(); await verifyPassword("pw", stored);
  const ms = performance.now() - t0;
  console.log(`    scrypt verify took ${ms.toFixed(0)} ms`);
  assert.ok(ms > 50);
});
