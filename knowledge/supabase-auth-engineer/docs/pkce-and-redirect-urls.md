# PKCE flow, Site URL and the redirect allow-list

Sources (retrieved 2026-12-13, read from the docs repo because supabase.com is blocked here):
- https://supabase.com/docs/guides/auth/sessions/pkce-flow (raw: https://raw.githubusercontent.com/supabase/supabase/master/apps/docs/content/guides/auth/sessions/pkce-flow.mdx)
- https://supabase.com/docs/guides/auth/redirect-urls (raw: .../content/guides/auth/redirect-urls.mdx)

## PKCE (quoted)
- "After a successful verification, the user is redirected to your app with a URL that looks like this: `https://yourapp.com/...?code=<...>`". "The `code` parameter ... can be exchanged for an access token by calling `exchangeCodeForSession(code)`."
- "For security purposes, the code has a validity of 5 minutes and can only be exchanged for an access token once."
- "You may also configure the client library to automatically exchange it for a session after a successful redirect. This can be done by setting the `detectSessionInUrl` option to `true`." Example options: `detectSessionInUrl: true, flowType: 'pkce'`.

## Site URL and redirect URLs (quoted)
- "The URL in `redirectTo` should match the Redirect URLs list configuration. If `redirectTo` is missing or Supabase Auth doesn't allow it, Supabase Auth uses a fallback. For a request from a browser, the fallback is the root URL of the site that sent it, if that URL is allowed. Otherwise, it's your Site URL."
- "Change this from `http://localhost:3000` to your production URL (for example, https://example.com). This setting is critical for email confirmations and password resets."
- Wildcards: "`*` matches any sequence of non-separator characters", "`**` matches any sequence of characters". "The separator characters in a URL are defined as `.` and `/`."
- "While the "globstar" (`**`) is useful for local development and preview URLs, we recommend setting the exact redirect URL path for your site URL in production."
- Netlify: "set the `SITE_URL` to your official site URL. Add the following additional redirect URLs for local development and deployment previews: `http://localhost:3000/**`, `https://**--my_org.netlify.app/**`".

## Beach Day settings (for the docs/06 runbook)
| Setting | Value |
| --- | --- |
| Site URL | `https://<production-site>` (exact) |
| Redirect URLs (production) | `https://<production-site>/auth/callback`, `https://<production-site>/auth/reset` (exact paths) |
| Redirect URLs (previews) | `https://**--<netlify-site-name>.netlify.app/**` |
| Redirect URLs (local dev) | `http://localhost:<vite-port>/**` (remove if not needed) |
- Preview wildcard trade-off: any deploy preview of our site can receive auth redirects. Previews never get `GITHUB_TOKEN` (D5) and Approve requires `super_admin`, but a hostile preview could capture a code meant for it. `security-engineer` decides whether previews get auth at all.
- The PKCE code is single-use and valid 5 minutes, and the verifier stays in the browser that started the flow (`../examples/03-supabase-js-auth.test.ts`).
