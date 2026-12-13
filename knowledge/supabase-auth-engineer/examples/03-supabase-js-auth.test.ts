// Example 3: the browser auth calls of D6 with the real supabase-js client and a fake fetch (no network).
// Proves: the PKCE flow is used (createClient defaults to implicit, so flowType: 'pkce' is required),
// Google sign-in carries provider=google + an S256 code_challenge + redirect_to, the reset email carries
// redirect_to, sign-out revokes server-side, and the publishable key is the ONLY key ever sent.
// Run: node --experimental-strip-types --test 03-supabase-js-auth.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL_ = 'https://example-ref.supabase.co';                    // VITE_SUPABASE_URL placeholder
const PUBLISHABLE = 'sb_publishable_TESTONLY0000000000';            // VITE_SUPABASE_PUBLISHABLE_KEY placeholder
const SITE = 'https://beachday.example';
const ACCESS = 'eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEiLCJhdWQiOiJhdXRoZW50aWNhdGVkIiwicm9sZSI6ImF1dGhlbnRpY2F0ZWQiLCJleHAiOjQxMDI0NDQ4MDB9.c2ln';
const USER = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'user-a@example.test',
  app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-13T00:00:00Z' };

type Call = { method: string; url: URL; headers: Headers; body: any };
function setup() {
  const calls: Call[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const text = await req.text();
    calls.push({ method: req.method, url: new URL(req.url), headers: req.headers, body: text ? JSON.parse(text) : undefined });
    const path = new URL(req.url).pathname;
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
    if (path === '/auth/v1/signup') return json({ ...USER, confirmation_sent_at: '2026-12-13T00:00:00Z' });   // confirmation on: no session
    if (path === '/auth/v1/token') return json({ access_token: ACCESS, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r1', user: USER });
    if (path === '/auth/v1/recover') return json({});
    if (path === '/auth/v1/logout') return new Response(null, { status: 204 });
    if (path === '/auth/v1/user') return json(USER);
    return json({ msg: 'unexpected ' + path }, 404);
  }) as typeof fetch;
  const mem = new Map<string, string>();
  const supabase: SupabaseClient = createClient(URL_, PUBLISHABLE, {
    auth: {
      flowType: 'pkce',                 // required: the supabase-js default is the implicit flow
      storage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: k => void mem.delete(k) },
      autoRefreshToken: false, detectSessionInUrl: false, persistSession: true,
    },
    global: { fetch: fetchFn },
  });
  return { supabase, calls, mem };
}

/** The publishable key is the only key sent; Authorization is either absent, the publishable key, or a user access token. */
function assertOnlyPublishableKey(calls: Call[]) {
  assert.ok(calls.length > 0);
  for (const c of calls) {
    assert.equal(c.url.origin, URL_, 'only the project URL is called');
    assert.equal(c.headers.get('apikey'), PUBLISHABLE, `${c.url.pathname}: apikey`);
    const auth = c.headers.get('authorization');
    assert.ok(auth === null || auth === `Bearer ${PUBLISHABLE}` || auth === `Bearer ${ACCESS}`, `${c.url.pathname}: authorization ${auth}`);
    const all = JSON.stringify([...c.headers]) + c.url.search + JSON.stringify(c.body ?? '');
    assert.ok(!/sb_secret_|service_role/.test(all), 'no secret or service_role key anywhere (negative check)');
  }
}

test('signUp: email + password with emailRedirectTo and a PKCE challenge; no session until the email is confirmed', async () => {
  const { supabase, calls } = setup();
  const { data, error } = await supabase.auth.signUp({ email: 'user-a@example.test', password: 'correct horse battery staple',
    options: { emailRedirectTo: `${SITE}/auth/callback` } });
  assert.equal(error, null);
  assert.equal(data.session, null, 'email confirmation on: no session yet');
  const c = calls[0]!;
  assert.equal(c.method, 'POST'); assert.equal(c.url.pathname, '/auth/v1/signup');
  assert.equal(c.url.searchParams.get('redirect_to'), `${SITE}/auth/callback`);
  assert.equal(c.body.code_challenge_method, 's256');
  assert.match(c.body.code_challenge, /^[A-Za-z0-9_-]{43}$/);
  assertOnlyPublishableKey(calls);
});

test('signInWithPassword: POST /token?grant_type=password, session stored, then the user token is used', async () => {
  const { supabase, calls } = setup();
  const { data, error } = await supabase.auth.signInWithPassword({ email: 'user-a@example.test', password: 'correct horse battery staple' });
  assert.equal(error, null);
  assert.equal(data.session?.access_token, ACCESS);
  assert.equal(calls[0]!.url.pathname, '/auth/v1/token');
  assert.equal(calls[0]!.url.searchParams.get('grant_type'), 'password');
  const { data: s } = await supabase.auth.getSession();
  assert.equal(s.session?.access_token, ACCESS, 'this is the token the browser sends to our functions as Authorization: Bearer');
  assertOnlyPublishableKey(calls);
});

test('signInWithOAuth (Google): provider=google, S256 code_challenge, redirect_to; no network call; verifier kept locally', async () => {
  const { supabase, calls, mem } = setup();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google',
    options: { redirectTo: `${SITE}/auth/callback`, skipBrowserRedirect: true } });
  assert.equal(error, null);
  const u = new URL(data.url!);
  assert.equal(u.origin + u.pathname, `${URL_}/auth/v1/authorize`);
  assert.equal(u.searchParams.get('provider'), 'google');
  assert.equal(u.searchParams.get('redirect_to'), `${SITE}/auth/callback`);
  assert.equal(u.searchParams.get('code_challenge_method'), 's256');
  assert.match(u.searchParams.get('code_challenge')!, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(![...u.searchParams.keys()].some(k => /key|secret/i.test(k)), 'no key in the authorize URL');
  assert.equal(calls.length, 0, 'building the URL makes no request');
  assert.ok([...mem.keys()].some(k => k.endsWith('-code-verifier')), 'PKCE verifier stored for exchangeCodeForSession');
});

test('resetPasswordForEmail: POST /recover with redirect_to the reset page and a PKCE challenge', async () => {
  const { supabase, calls } = setup();
  const { error } = await supabase.auth.resetPasswordForEmail('user-a@example.test', { redirectTo: `${SITE}/auth/reset` });
  assert.equal(error, null);
  const c = calls[0]!;
  assert.equal(c.url.pathname, '/auth/v1/recover');
  assert.equal(c.url.searchParams.get('redirect_to'), `${SITE}/auth/reset`);
  assert.equal(c.body.email, 'user-a@example.test');
  assert.equal(c.body.code_challenge_method, 's256');
  assertOnlyPublishableKey(calls);
});

test('updateUser({ password }) after recovery: PUT /user with the user access token', async () => {
  const { supabase, calls } = setup();
  await supabase.auth.signInWithPassword({ email: 'user-a@example.test', password: 'old password value' });
  const { error } = await supabase.auth.updateUser({ password: 'new password value' });
  assert.equal(error, null);
  const c = calls.find(x => x.url.pathname === '/auth/v1/user')!;
  assert.equal(c.method, 'PUT');
  assert.equal(c.headers.get('authorization'), `Bearer ${ACCESS}`);
  assert.equal(c.body.password, 'new password value');
  assertOnlyPublishableKey(calls);
});

test('signOut({ scope: "local" }): revokes on the server with the user token and clears the stored session', async () => {
  const { supabase, calls } = setup();
  await supabase.auth.signInWithPassword({ email: 'user-a@example.test', password: 'correct horse battery staple' });
  const events: string[] = [];
  supabase.auth.onAuthStateChange(e => { events.push(e); });
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  assert.equal(error, null);
  const c = calls.find(x => x.url.pathname === '/auth/v1/logout')!;
  assert.equal(c.method, 'POST');
  assert.equal(c.url.searchParams.get('scope'), 'local');
  assert.equal(c.headers.get('authorization'), `Bearer ${ACCESS}`);
  assert.equal((await supabase.auth.getSession()).data.session, null);
  assert.ok(events.includes('SIGNED_OUT'));
  assertOnlyPublishableKey(calls);
});

test('why flowType matters: without it, supabase-js uses the implicit flow (no code_challenge in the Google URL)', async () => {
  const implicit = createClient(URL_, PUBLISHABLE, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data } = await implicit.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${SITE}/auth/callback`, skipBrowserRedirect: true } });
  assert.equal(new URL(data.url!).searchParams.get('code_challenge'), null);
});
