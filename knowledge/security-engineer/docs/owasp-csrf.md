# OWASP CSRF Prevention: console POST endpoints

Source: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html (retrieved 2026-12-13).

## Recommendations (copied summary list)
- "If your software targets only modern browsers, you may rely on **Fetch Metadata headers** together with the fallback options described below".
- "Stateful software should use the synchronizer token pattern". "Stateless software should use double submit cookies". The *Signed* Double-Submit Cookie is "RECOMMENDED". The naive version is "DISCOURAGED".
- "If an API-driven site can't use `<form>` tags, consider using custom request headers".
- "SameSite Cookie Attribute can be used for session cookies but be careful to NOT set a cookie specifically for a domain."
- Fetch Metadata: servers can use "most importantly `Sec-Fetch-Site` — as a lightweight and reliable method to block obvious cross-site requests". "Because some legacy browsers do not send `Sec-Fetch-*` headers, a fallback to standard origin verification" (the `Origin` header) is needed.

## Beach Day under D6 (bearer tokens, no cookies)
- CSRF needs an ambient credential that the browser attaches by itself. D6 sends the Supabase access token in the `Authorization` header, which a cross-site form or `fetch` can't set without a CORS preflight that our functions never approve (no `Access-Control-Allow-*` headers). So there is **no CSRF token** and no session cookie.
- The `Origin` check stays as defence in depth (D6): every state-changing `/api/*` request must be POST, `Sec-Fetch-Site` (when present) must be `same-origin`, and `Origin` must equal the site origin exactly. Missing `Origin` is refused. Runs before any token work: `../examples/04-jwks-cache-and-role.test.ts`.
- New CSRF-like risk: **login CSRF / code injection** through the auth redirect. PKCE covers a stolen code but not a flow the attacker starts; the redirect allow-list is the control (`owasp-oauth2-browser-storage.md`).

## Superseded by D6 (kept for history): the cookie-era layered check
1. Method must be POST. GET never changes state.
2. `Sec-Fetch-Site` must be `same-origin` if present; reject `cross-site` and `same-site`.
3. If `Sec-Fetch-Site` is absent, `Origin` must equal the site origin exactly. Reject a missing `Origin` on POST.
4. A custom header `X-Beach-Day: 1` is required. A cross-site form can't set it.
5. The session cookie is `SameSite=Strict` (defence in depth).
