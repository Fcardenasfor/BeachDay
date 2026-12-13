// Reference shape for netlify/functions/_shared/auth.ts (D6). Used by 02-auth-guard.test.ts.
// Every request: Bearer token → verify signature (project JWKS), iss, aud = authenticated, exp, sub
// → read the caller's role from public.profiles with supabase-js built from the PUBLISHABLE key plus the
// caller's own token (RLS returns only their row) → 401 / 403 / pass. No caching of tokens or roles.
// Sources: knowledge/supabase-auth-engineer/docs/jwts-signing-keys-jwks.md, api-keys.md, row-level-security.md.
import { jwtVerify, type JWTVerifyGetKey } from 'jose';
import { createClient } from '@supabase/supabase-js';

export interface AuthConfig {
  supabaseUrl: string;          // SUPABASE_URL, e.g. https://<project-ref>.supabase.co
  publishableKey: string;       // SUPABASE_PUBLISHABLE_KEY (sb_publishable_...). Never the secret or service_role key.
  jwks: JWTVerifyGetKey;        // production: createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`))
  fetch?: typeof fetch;         // injectable for tests
  now?: () => Date;             // injectable for tests
}
export type AuthResult = { ok: true; userId: string } | { ok: false; response: Response };

const BEARER = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Fails at start-up if the configured key is anything but a publishable key (D6). */
export function assertPublishableKey(key: string): void {
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error('SUPABASE_PUBLISHABLE_KEY must be a publishable key (sb_publishable_...); secret, service_role and legacy JWT keys are never used');
  }
}

const deny = (status: 401 | 403 | 503, error: string): AuthResult => ({
  ok: false,
  response: new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      ...(status === 401 ? { 'www-authenticate': 'Bearer' } : {}),
    },
  }),
});

export async function requireSuperAdmin(req: Request, cfg: AuthConfig): Promise<AuthResult> {
  assertPublishableKey(cfg.publishableKey);
  const m = BEARER.exec(req.headers.get('authorization') ?? '');
  if (!m) return deny(401, 'unauthorized');
  const token = m[1]!;

  let sub: string;
  try {
    const { payload } = await jwtVerify(token, cfg.jwks, {
      issuer: `${cfg.supabaseUrl}/auth/v1`,
      audience: 'authenticated',
      algorithms: ['ES256', 'RS256'],          // asymmetric signing keys only; HS256 and "none" are rejected
      requiredClaims: ['exp', 'sub'],
      currentDate: cfg.now?.(),
    });
    if (payload.role !== 'authenticated' || typeof payload.sub !== 'string' || !UUID.test(payload.sub)) throw new Error('bad claims');
    sub = payload.sub;
  } catch {
    return deny(401, 'unauthorized');          // never echo the reason or the token
  }

  // Role lookup: publishable key in `apikey`, the caller's own token in Authorization. RLS limits it to their row.
  const supabase = createClient(cfg.supabaseUrl, cfg.publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` }, fetch: cfg.fetch },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  // .retry(false): postgrest-js otherwise retries GETs on 503/520 with 1 s, 2 s, 4 s backoff; the guard fails fast.
  const { data, error, status } = await supabase.from('profiles').select('role').eq('id', sub).retry(false).maybeSingle();
  if (error) return status === 401 ? deny(401, 'unauthorized') : deny(503, 'auth_unavailable'); // fail closed
  if (data?.role !== 'super_admin') return deny(403, 'forbidden');                              // no row, or role 'user'
  return { ok: true, userId: sub };
}
