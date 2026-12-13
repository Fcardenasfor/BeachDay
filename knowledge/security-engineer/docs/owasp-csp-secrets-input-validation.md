# OWASP: CSP, Secrets Management, Input Validation (short notes)

Sources (retrieved 2026-12-13 from the official OWASP/CheatSheetSeries GitHub repo):
- https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html

## CSP
- `X-Frame-Options` "has been obsoleted by the `frame-ancestors` CSP directive". Use `frame-ancestors 'none'`.
- OWASP prefers a **strict CSP** (nonce- or hash-based, optionally `'strict-dynamic'`) over allow-lists, citing Google's research "CSP Is Dead, Long Live CSP!".
- Nonces are "unique one-time-use random values that you generate for each HTTP response". A static Netlify site can't vary per response without an edge function, so Beach Day uses **hash-free, script-src 'self'** with no inline scripts (Vite bundles everything). See netlify-engineer's `_headers` example.

## Secrets management
- "Secrets management spans lifecycle governance, least-privilege access, automated rotation, auditing, and runtime memory protection."
- "Enforce the principle of least privilege across all secrets infrastructure."
- Rotation: "Dual-Credential Phased Rotation: ... introduce a new credential, migrate consumers during a bounded overlap period, and revoke the old credential". For the GitHub PAT, create the new token, update the Netlify env var, redeploy, then revoke the old one.

## Input validation
- "Define what the application accepts and reject values outside those rules. Do not try to recognize every malicious string." Use an **allow-list**, not a deny-list.
- "Reject a value that contains CR, LF or NUL instead of stripping the characters".
- "Assuming regex or Unicode normalization makes data safe" is listed as a mistake. Match the whole value and keep limits on size.
- Beach Day applies this to proposal file paths ([`../examples/03-path-allowlist.test.ts`](../examples/03-path-allowlist.test.ts)).
