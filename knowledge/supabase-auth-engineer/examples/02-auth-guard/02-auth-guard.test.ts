// Example 2: the Netlify Function auth guard for D6, with a local ES256 key pair and JWKS (jose) and a fake
// fetch standing in for the Supabase Data API. No network, no real project, no real keys.
// Run: node --experimental-strip-types --test 02-auth-guard.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT, generateKeyPair, exportJWK, createLocalJWKSet, type JWK } from 'jose';
import { requireSuperAdmin, assertPublishableKey, type AuthConfig } from './guard.ts';

const URL_ = 'https://example-ref.supabase.co';
const PUBLISHABLE = 'sb_publishable_TESTONLY0000000000';            // placeholder, not a real key
const ISS = `${URL_}/auth/v1`;
const NOW = new Date('2026-12-13T12:00:00Z');
const t = Math.floor(NOW.getTime() / 1000);
const ADMIN = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const NOBODY = '33333333-3333-4333-8333-333333333333';

const { publicKey, privateKey } = await generateKeyPair('ES256');
const other = await generateKeyPair('ES256');                        // an attacker's key
const pub: JWK = { ...(await exportJWK(publicKey)), kid: 'key-1', alg: 'ES256', use: 'sig' };
const jwks = createLocalJWKSet({ keys: [pub] });

type Claims = Record<string, unknown>;
async function token(claims: Claims = {}, key = privateKey, header: Record<string, string> = {}) {
  const base: Claims = { iss: ISS, aud: 'authenticated', sub: ADMIN, role: 'authenticated', iat: t - 60, exp: t + 3600, ...claims };
  for (const k of Object.keys(base)) if (base[k] === undefined) delete base[k];
  return new SignJWT(base).setProtectedHeader({ alg: 'ES256', kid: 'key-1', typ: 'JWT', ...header }).sign(key);
}

// Fake Data API: answers GET /rest/v1/profiles?select=role&id=eq.<uuid> from `roles`, and records each call.
function fakeDataApi(roles: Record<string, string>, opts: { status?: number } = {}) {
  const calls: { url: URL; apikey: string | null; authorization: string | null }[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    calls.push({ url, apikey: req.headers.get('apikey'), authorization: req.headers.get('authorization') });
    if (opts.status) return new Response(JSON.stringify({ message: 'upstream' }), { status: opts.status, headers: { 'content-type': 'application/json' } });
    assert.equal(url.origin + url.pathname, `${URL_}/rest/v1/profiles`);
    // RLS stand-in: only the row whose id equals the token's sub is visible.
    const tokenSub = JSON.parse(Buffer.from(req.headers.get('authorization')!.split('.')[1]!, 'base64url').toString()).sub;
    const id = url.searchParams.get('id')!.replace(/^eq\./, '');
    const rows = id === tokenSub && roles[id] ? [{ role: roles[id] }] : [];
    return new Response(JSON.stringify(rows), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { fetchFn, calls };
}

const cfg = (fetchFn: typeof fetch): AuthConfig => ({ supabaseUrl: URL_, publishableKey: PUBLISHABLE, jwks, fetch: fetchFn, now: () => NOW });
const call = (c: AuthConfig, authorization?: string) =>
  requireSuperAdmin(new Request('https://beachday.example/api/agent-chat', { method: 'POST', headers: authorization ? { authorization } : {} }), c);

async function expectStatus(authorization: string | undefined, status: number, roles = { [ADMIN]: 'super_admin', [USER]: 'user' }) {
  const api = fakeDataApi(roles);
  const r = await call(cfg(api.fetchFn), authorization);
  assert.equal(r.ok, false, 'should be denied');
  if (!r.ok) {
    assert.equal(r.response.status, status);
    assert.equal(r.response.headers.get('cache-control'), 'no-store');
    const body = await r.response.text();
    assert.ok(!body.includes('eyJ'), 'never echoes a token');
  }
  return api;
}

test('401: missing, non-Bearer or malformed Authorization, and no Data API call is made', async () => {
  for (const h of [undefined, 'Basic dXNlcjpwYXNz', 'Bearer', 'Bearer abc', `bearer ${await token()}`, `Bearer ${await token()} extra`]) {
    const api = await expectStatus(h, 401);
    assert.equal(api.calls.length, 0, `no lookup for ${h}`);
  }
});

test('401: expired, bad signature, wrong iss, wrong aud, anon role, missing sub, HS256 or alg none', async () => {
  const cases: [string, string][] = [
    ['expired', await token({ exp: t - 1 })],
    ['bad signature', await token({}, other.privateKey)],
    ['wrong iss', await token({ iss: 'https://attacker-ref.supabase.co/auth/v1' })],
    ['wrong aud', await token({ aud: 'anon' })],
    ['anon role', await token({ role: 'anon' })],
    ['service_role claim', await token({ role: 'service_role' })],
    ['missing sub', await token({ sub: undefined })],
    ['non-uuid sub', await token({ sub: 'admin' })],
    ['alg none', `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${(await token()).split('.')[1]}.sig`],
    ['HS256 header', `${Buffer.from('{"alg":"HS256","kid":"key-1"}').toString('base64url')}.${(await token()).split('.')[1]}.${(await token()).split('.')[2]}`],
  ];
  for (const [label, jwt] of cases) {
    const api = await expectStatus(`Bearer ${jwt}`, 401);
    assert.equal(api.calls.length, 0, `${label}: no lookup before the token is valid`);
  }
});

test('403: valid token but role user, or no profile row', async () => {
  await expectStatus(`Bearer ${await token({ sub: USER })}`, 403);
  await expectStatus(`Bearer ${await token({ sub: NOBODY })}`, 403);
});

test('403: user_metadata or app_metadata claiming super_admin is ignored', async () => {
  const jwt = await token({ sub: USER, user_metadata: { role: 'super_admin' }, app_metadata: { role: 'super_admin' } });
  await expectStatus(`Bearer ${jwt}`, 403);
});

test('200: super_admin passes; lookup sends the publishable key as apikey and the caller token as Authorization', async () => {
  const jwt = await token();
  const api = fakeDataApi({ [ADMIN]: 'super_admin' });
  const r = await call(cfg(api.fetchFn), `Bearer ${jwt}`);
  assert.deepEqual(r, { ok: true, userId: ADMIN });
  assert.equal(api.calls.length, 1);
  assert.equal(api.calls[0]!.apikey, PUBLISHABLE);
  assert.equal(api.calls[0]!.authorization, `Bearer ${jwt}`);
  assert.equal(api.calls[0]!.url.searchParams.get('select'), 'role');
  assert.equal(api.calls[0]!.url.searchParams.get('id'), `eq.${ADMIN}`);
});

test('no caching: the role is read on every request, so a demotion takes effect on the next call', async () => {
  const roles: Record<string, string> = { [ADMIN]: 'super_admin' };
  const api = fakeDataApi(roles);
  const jwt = `Bearer ${await token()}`;
  assert.equal((await call(cfg(api.fetchFn), jwt)).ok, true);
  roles[ADMIN] = 'user';
  const second = await call(cfg(api.fetchFn), jwt);
  assert.equal(second.ok, false);
  if (!second.ok) assert.equal(second.response.status, 403);
  assert.equal(api.calls.length, 2);
});

test('fail closed: Data API 401 gives 401, other upstream errors give 503, never a pass', async () => {
  const jwt = `Bearer ${await token()}`;
  for (const [upstream, expected] of [[401, 401], [500, 503], [503, 503]] as const) {
    const api = fakeDataApi({}, { status: upstream });
    const r = await call(cfg(api.fetchFn), jwt);
    assert.equal(r.ok, false);
    assert.equal(api.calls.length, 1, 'one attempt, no retry loop inside the guard');
    if (!r.ok) assert.equal(r.response.status, expected, `upstream ${upstream}`);
  }
});

test('config: only a publishable key is accepted (negative test: secret and legacy JWT keys are refused)', () => {
  assert.doesNotThrow(() => assertPublishableKey(PUBLISHABLE));
  for (const bad of ['sb_secret_TESTONLY000', 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.x', '', 'sb_publishable_']) {
    assert.throws(() => assertPublishableKey(bad), /publishable key/, bad);
  }
});
