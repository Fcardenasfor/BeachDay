# Headers and CSP on Netlify

**Source status:** Netlify's custom-headers page (https://docs.netlify.com/manage/routing/headers/) couldn't be fetched in this pass (the host isn't reachable from the build environment). The syntax below comes from:
- `docs/03-architecture.md`, written from Netlify's file-based configuration docs in the first research pass;
- OWASP's CSP cheat sheet (see security-engineer's notes);
- MDN's manifest page for the manifest content type.

Re-check the Netlify page before relying on edge cases such as header merging and wildcard precedence.

## Two equivalent places
- `netlify.toml`: `[[headers]]` blocks with `for = "/path"` and a `[headers.values]` table.
- `public/_headers`: a plain-text file in the publish directory; each path line is followed by indented `Name: value` lines.

Beach Day keeps headers in **`netlify.toml`**, one reviewed file owned by netlify-engineer and reviewed by security-engineer. Don't use both for the same path.

## Beach Day baseline
| Header | Value | Why |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'; connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com; img-src 'self' data:; style-src 'self'; script-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | No inline script; the browser calls Open-Meteo directly; no framing (OWASP: `frame-ancestors` replaces X-Frame-Options) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | |
| `X-Content-Type-Options` | `nosniff` | |
| `Permissions-Policy` | `geolocation=(), camera=(), microphone=()` | We never use location (privacy note in open-meteo-integration) |
| `Content-Type` on `/manifest.webmanifest` | `application/manifest+json` | MDN Manifest page |
| `Cache-Control` on `/sw.js` | `no-cache` | Lets the browser pick up service-worker updates promptly |
| `Cache-Control` on `/assets/*` | `public, max-age=31536000, immutable` | Vite hashes the filenames |
| `Cache-Control` on `/api/*` | `no-store` | Set in the function responses |
