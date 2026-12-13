# Headers and CSP on Netlify

Sources: https://docs.netlify.com/manage/routing/headers/ and https://docs.netlify.com/manage/routing/redirects/overview/ (both retrieved 2026-12-13; an earlier pass could not reach them). OWASP's CSP cheat sheet (see security-engineer's notes); MDN's manifest page for the manifest content type.

## Facts from the Netlify pages (copied or condensed)
- Two ways: a `_headers` file in the publish directory, or `[[headers]]` tables in `netlify.toml` with `for` and a `[headers.values]` map. Header names are case insensitive. Wildcards (`*`) can sit anywhere in a path segment; placeholders (`:name`) only at the start of a segment; not both in one segment.
- "Custom headers apply only to files Netlify serves from our own backing store." For "a URL handled by a function ... custom headers won't be applied to that content", so **function responses must set their own headers** (`Cache-Control: no-store` on `/api/*` is set in code, not in `netlify.toml`).
- Headers are "global for all builds and cannot be scoped for specific branches or deploy contexts" (the workaround is copying a different `_headers` file in the build command). So **Deploy Previews get the same CSP as production**, including the Supabase origin.
- Same field name repeated: values are concatenated into one header (RFC 7230). The page does not say how two different matching `[[headers]]` blocks merge a *same-named* field, so don't set the same header name in overlapping blocks; check with `curl -I` on a Deploy Preview.
- Custom values for some names are ignored because Netlify sets them (`Content-Length`, `Content-Encoding`, `Location`, `Set-Cookie` may be overridden, and others). We use none of them.
- Redirects: rules in `_redirects` are processed first, then `netlify.toml` `[[redirects]]`; "The redirects engine will process the first matching rule". TOML keys: `from`, `to`, `status` (301 default), `force` (false default), `query`, `conditions`. A rewrite is `status = 200`. With `force = false`, a rule only applies when no file exists at the path, which is what we want for `/auth/callback` and `/auth/reset` (no such static files). The SPA-fallback wording and the shadowing page (https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/) were not fetched; confirm on a Deploy Preview that `/auth/callback?code=x` returns the app HTML with status 200.

## Two equivalent places
- `netlify.toml`: `[[headers]]` blocks with `for = "/path"` and a `[headers.values]` table.
- `public/_headers`: a plain-text file in the publish directory; each path line is followed by indented `Name: value` lines.

Beach Day keeps headers in **`netlify.toml`**, one reviewed file owned by netlify-engineer and reviewed by security-engineer. Don't use both for the same path.

## Beach Day baseline
| Header | Value | Why |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'; connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com https://<project-ref>.supabase.co; img-src 'self' data:; style-src 'self'; script-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | No inline script; the browser calls Open-Meteo directly and Supabase Auth through supabase-js (D6; Google sign-in is a full-page redirect, so no Google origin); no framing (OWASP: `frame-ancestors` replaces X-Frame-Options) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | |
| `X-Content-Type-Options` | `nosniff` | |
| `Permissions-Policy` | `geolocation=(), camera=(), microphone=()` | We never use location (privacy note in open-meteo-integration) |
| `Content-Type` on `/manifest.webmanifest` | `application/manifest+json` | MDN Manifest page |
| `Cache-Control` on `/sw.js` | `no-cache` | Lets the browser pick up service-worker updates promptly |
| `Cache-Control` on `/assets/*` | `public, max-age=31536000, immutable` | Vite hashes the filenames |
| `Cache-Control` on `/api/*` | `no-store` | Set in the function responses |
| `Cache-Control` on `/auth/*` | `no-cache` | The SPA shell for `/auth/callback` and `/auth/reset` is revalidated every time, never served from a long-lived cache (pwa-mobile-engineer T3; D6). The page holds a one-time `?code=` in its URL, which `Referrer-Policy` keeps from leaking to other origins |

## SPA rewrite for the auth pages (D6)
```toml
[[redirects]]
  from = "/auth/callback"
  to = "/index.html"
  status = 200
[[redirects]]
  from = "/auth/reset"
  to = "/index.html"
  status = 200
```
Both are rewrites (status 200), so the browser URL, including `?code=...`, stays as supabase-js expects. The service worker must not cache these two paths either (skill `pwa-platform`).

## CSP and Supabase (D6)
- `connect-src` gets the exact origin `https://<project-ref>.supabase.co` (no wildcard `*.supabase.co`). supabase-js here uses only Auth (`/auth/v1`); no Realtime websocket, so no `wss:` entry. If Realtime is ever added, that is a CSP change reviewed by security-engineer.
- Nothing else is added. supabase-js keeps the session in `localStorage`; the strict CSP (`script-src 'self'`, no inline or third-party script) is the mitigation that security-engineer records.
