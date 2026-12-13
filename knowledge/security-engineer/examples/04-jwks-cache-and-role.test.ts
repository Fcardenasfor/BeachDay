// Example 4: the request gate for a protected Beach Day function under D6, with the JWKS caching policy that
// security-engineer approved (docs/security/threat-model.md §4, decision Q1):
//   - jose createRemoteJWKSet in module scope: public keys cached in a warm instance for at most 10 min,
//     30 s cooldown for unknown kids, 5 s fetch timeout, never persisted (no jwksCache symbol), never Infinity.
//   - The ROLE is never cached: it is looked up on every request, so a demotion applies on the next call.
//   - JWKS outage fails closed (503, no stale-key fallback); Origin is checked before any token work.
// The production guard is netlify/functions/_lib/auth/guard.mts (owner supabase-auth-engineer, ADR 0002);
// its full 401/403 test set is knowledge/supabase-auth-engineer/examples/02-auth-guard/. This file proves
// the cache bounds with a fake clock and a fake JWKS endpoint. No network, no real project, no real keys.
// Run: node --experimental-strip-types --test 04-jwks-cache-and-role.test.ts
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import {
  createRemoteJWKSet, customFetch, jwksCache, jwtVerify, errors, SignJWT, generateKeyPair, exportJWK,
  type JWK, type JWTVerifyGetKey, type RemoteJWKSetOptions,
} from "jose";

// ---- Policy (approved values) -------------------------------------------------------------------------
export const JWKS_OPTIONS = { cacheMaxAge: 600_000, cooldownDuration: 30_000, timeoutDuration: 5_000 } as const;

export function assertJwksPolicy(opts: RemoteJWKSetOptions): void {
  const max = opts.cacheMaxAge, cool = opts.cooldownDuration, to = opts.timeoutDuration;
  if (typeof max !== "number" || !Number.isFinite(max) || max <= 0 || max > 600_000) throw new Error("cacheMaxAge must be set, finite and <= 10 min");
  if (typeof cool !== "number" || cool < 1_000 || cool > max) throw new Error("cooldownDuration must be 1 s .. cacheMaxAge");
  if (typeof to !== "number" || to <= 0 || to > 5_000) throw new Error("timeoutDuration must be <= 5 s");
  if (jwksCache in opts) throw new Error("no persisted JWKS cache (jwksCache) is allowed");
}

/** JWKS URL comes only from SUPABASE_URL, never from the token (iss, jku, x5u, jwk headers are ignored). */
export function jwksUrl(supabaseUrl: string): URL {
  const u = new URL(supabaseUrl);
  if (u.protocol !== "https:" || u.pathname !== "/" || u.search || u.hash) throw new Error("SUPABASE_URL must be a bare https origin");
  return new URL("/auth/v1/.well-known/jwks.json", u);
}

class KeysUnavailable extends Error {}
/** Wrap the remote set so a fetch failure (timeout, non-200, bad JSON, network) is told apart from a bad token. */
export function keyResolver(supabaseUrl: string, fetchImpl?: typeof fetch): JWTVerifyGetKey {
  const opts: RemoteJWKSetOptions = { ...JWKS_OPTIONS, ...(fetchImpl ? { [customFetch]: fetchImpl } : {}) };
  assertJwksPolicy(opts);
  const remote = createRemoteJWKSet(jwksUrl(supabaseUrl), opts);
  return async (header, token) => {
    try { return await remote(header, token); }
    catch (e) {
      if (e instanceof errors.JWKSNoMatchingKey || e instanceof errors.JWKSMultipleMatchingKeys) throw e; // bad token → 401
      throw new KeysUnavailable();                                                                         // keys unknown → 503
    }
  };
}

// ---- Gate ---------------------------------------------------------------------------------------------
type RoleLookup = (sub: string, token: string) => Promise<{ kind: "ok"; role: string | null } | { kind: "unauthorized" } | { kind: "unavailable" }>;
interface Deps { siteOrigin: string; supabaseUrl: string; keys: JWTVerifyGetKey; lookupRole: RoleLookup }
const BEARER = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const deny = (status: number, error: string) => ({ ok: false as const, status, error });

export async function gate(req: Request, d: Deps) {
  if (req.method !== "POST") return deny(405, "method_not_allowed");
  // Origin: defence in depth. Bearer tokens are never sent automatically, so there is no ambient credential.
  const sfs = req.headers.get("sec-fetch-site");
  if ((sfs !== null && sfs !== "same-origin") || req.headers.get("origin") !== d.siteOrigin) return deny(403, "forbidden");
  const m = BEARER.exec(req.headers.get("authorization") ?? "");
  if (!m) return deny(401, "unauthorized");
  let sub: string;
  try {
    const { payload } = await jwtVerify(m[1]!, d.keys, {
      issuer: `${d.supabaseUrl}/auth/v1`, audience: "authenticated", algorithms: ["ES256", "RS256"], requiredClaims: ["exp", "sub"],
    });
    if (payload.role !== "authenticated" || typeof payload.sub !== "string" || !UUID.test(payload.sub)) return deny(401, "unauthorized");
    sub = payload.sub;
  } catch (e) {
    return e instanceof KeysUnavailable ? deny(503, "auth_unavailable") : deny(401, "unauthorized");
  }
  const r = await d.lookupRole(sub, m[1]!);       // every request; no role cache
  if (r.kind === "unauthorized") return deny(401, "unauthorized");
  if (r.kind === "unavailable") return deny(503, "auth_unavailable");
  if (r.role !== "super_admin") return deny(403, "forbidden");
  return { ok: true as const, userId: sub };
}

// ---- Test fixtures ------------------------------------------------------------------------------------
const SITE = "https://beachday.example", SB = "https://example-ref.supabase.co", ISS = `${SB}/auth/v1`;
const ADMIN = "11111111-1111-4111-8111-111111111111";
const T0 = Date.UTC(2026, 11, 13, 12);
const k1 = await generateKeyPair("ES256"), k2 = await generateKeyPair("ES256"), attacker = await generateKeyPair("ES256");
const jwk = async (k: CryptoKey, kid: string): Promise<JWK> => ({ ...(await exportJWK(k)), kid, alg: "ES256", use: "sig" });
const PUB1 = await jwk(k1.publicKey, "key-1"), PUB2 = await jwk(k2.publicKey, "key-2"), PUB_ATT = await jwk(attacker.publicKey, "key-1");

function fakeJwksServer(initial: JWK[]) {
  const s = { keys: initial, status: 200, fetches: 0 };
  const fetchImpl = (async (url: string) => {
    s.fetches++;
    assert.equal(url, `${SB}/auth/v1/.well-known/jwks.json`);
    return new Response(JSON.stringify({ keys: s.keys }), { status: s.status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return { s, fetchImpl };
}
function roles(initial: Record<string, string>) {
  const table = { ...initial }; let calls = 0;
  const lookupRole: RoleLookup = async (sub) => { calls++; return { kind: "ok", role: table[sub] ?? null }; };
  return { table, lookupRole, calls: () => calls };
}
async function token(priv: CryptoKey, kid: string, header: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ role: "authenticated" }).setProtectedHeader({ alg: "ES256", kid, typ: "JWT", ...header })
    .setIssuer(ISS).setAudience("authenticated").setSubject(ADMIN).setIssuedAt(now).setExpirationTime(now + 3600).sign(priv);
}
const req = (jwt: string, headers: Record<string, string> = {}, method = "POST") =>
  new Request(`${SITE}/api/agent-chat`, { method, headers: { origin: SITE, "sec-fetch-site": "same-origin", authorization: `Bearer ${jwt}`, ...headers } });
function setup(keys: JWK[] = [PUB1]) {
  mock.timers.enable({ apis: ["Date"], now: T0 });
  const srv = fakeJwksServer(keys), rl = roles({ [ADMIN]: "super_admin" });
  const deps: Deps = { siteOrigin: SITE, supabaseUrl: SB, keys: keyResolver(SB, srv.fetchImpl), lookupRole: rl.lookupRole };
  return { srv, rl, deps };
}
const status = (r: Awaited<ReturnType<typeof gate>>) => (r.ok ? 200 : r.status);

// ---- Tests --------------------------------------------------------------------------------------------
test("policy: the approved options pass; unbounded, long, persisted or slow settings are refused", () => {
  assert.doesNotThrow(() => assertJwksPolicy({ ...JWKS_OPTIONS }));
  for (const bad of [{ ...JWKS_OPTIONS, cacheMaxAge: Infinity }, { ...JWKS_OPTIONS, cacheMaxAge: 600_001 }, { cooldownDuration: 30_000, timeoutDuration: 5_000 },
    { ...JWKS_OPTIONS, timeoutDuration: 30_000 }, { ...JWKS_OPTIONS, cooldownDuration: 0 }, { ...JWKS_OPTIONS, [jwksCache]: {} }] as RemoteJWKSetOptions[]) {
    assert.throws(() => assertJwksPolicy(bad));
  }
  assert.equal(jwksUrl(SB).href, `${SB}/auth/v1/.well-known/jwks.json`);
  for (const bad of ["http://example-ref.supabase.co", `${SB}/evil`, `${SB}/?x=1`]) assert.throws(() => jwksUrl(bad), bad);
});

test("warm instance: keys fetched once, role looked up on every request (no role cache)", async () => {
  const { srv, rl, deps } = setup();
  const jwt = await token(k1.privateKey, "key-1");
  for (let i = 0; i < 5; i++) { assert.equal(status(await gate(req(jwt), deps)), 200); mock.timers.tick(60_000); }
  assert.equal(srv.s.fetches, 1, "public keys cached");
  assert.equal(rl.calls(), 5, "role read every time");
  mock.timers.reset();
});

test("demotion applies on the very next request even though the keys are cached", async () => {
  const { rl, deps } = setup();
  const jwt = await token(k1.privateKey, "key-1");
  assert.equal(status(await gate(req(jwt), deps)), 200);
  rl.table[ADMIN] = "user";
  assert.equal(status(await gate(req(jwt), deps)), 403);
  mock.timers.reset();
});

test("key rotation: an unknown kid re-fetches only after the 30 s cooldown", async () => {
  const { srv, deps } = setup();
  assert.equal(status(await gate(req(await token(k1.privateKey, "key-1")), deps)), 200);
  srv.s.keys = [PUB1, PUB2];
  const jwt2 = await token(k2.privateKey, "key-2");
  assert.equal(status(await gate(req(jwt2), deps)), 401, "inside cooldown: no re-fetch, token refused");
  assert.equal(srv.s.fetches, 1);
  mock.timers.tick(30_001);
  assert.equal(status(await gate(req(jwt2), deps)), 200, "after cooldown: re-fetch finds key-2");
  assert.equal(srv.s.fetches, 2);
  mock.timers.reset();
});

test("revocation bound: a removed key is trusted for at most cacheMaxAge (10 min) in this instance", async () => {
  const { srv, deps } = setup();
  const jwt1 = await token(k1.privateKey, "key-1");
  assert.equal(status(await gate(req(jwt1), deps)), 200);
  srv.s.keys = [PUB2];                                    // key-1 revoked upstream
  mock.timers.tick(599_000);
  assert.equal(status(await gate(req(jwt1), deps)), 200, "still cached at 9 min 59 s (the accepted window)");
  mock.timers.tick(2_000);
  assert.equal(status(await gate(req(jwt1), deps)), 401, "after 10 min the set is re-fetched and key-1 is gone");
  mock.timers.reset();
});

test("fail closed: JWKS outage gives 503 with no role lookup, and stale keys are not reused", async () => {
  const { srv, rl, deps } = setup();
  const jwt = await token(k1.privateKey, "key-1");
  srv.s.status = 500;
  assert.equal(status(await gate(req(jwt), deps)), 503, "cold start, endpoint down");
  assert.equal(rl.calls(), 0);
  srv.s.status = 200;
  assert.equal(status(await gate(req(jwt), deps)), 200);
  srv.s.status = 500;
  mock.timers.tick(600_001);
  assert.equal(status(await gate(req(jwt), deps)), 503, "stale cache + outage: no stale fallback");
  mock.timers.reset();
});

test("forged keys: a token naming an embedded jwk or a jku is refused; the attacker key never reaches the cache", async () => {
  const { srv, deps } = setup();
  const embedded = await token(attacker.privateKey, "key-1", { jwk: { kty: PUB_ATT.kty, crv: PUB_ATT.crv, x: PUB_ATT.x, y: PUB_ATT.y } });
  const jku = await token(attacker.privateKey, "key-1", { jku: "https://evil.example/jwks.json" });
  assert.equal(status(await gate(req(embedded), deps)), 401);
  assert.equal(status(await gate(req(jku), deps)), 401);
  assert.equal(srv.s.fetches, 1, "only our own JWKS URL was fetched");
  mock.timers.reset();
});

test("Origin and method are checked before any token or key work", async () => {
  const { srv, rl, deps } = setup();
  const jwt = await token(k1.privateKey, "key-1");
  assert.equal(status(await gate(req(jwt, { origin: "https://evil.example", "sec-fetch-site": "cross-site" }), deps)), 403);
  assert.equal(status(await gate(req(jwt, { "sec-fetch-site": "same-site" }), deps)), 403);
  const noOrigin = req(jwt); const h = new Headers(noOrigin.headers); h.delete("origin");
  assert.equal(status(await gate(new Request(noOrigin.url, { method: "POST", headers: h }), deps)), 403);
  assert.equal(status(await gate(req(jwt, {}, "GET"), deps)), 405);
  assert.equal(srv.s.fetches + rl.calls(), 0);
  mock.timers.reset();
});
