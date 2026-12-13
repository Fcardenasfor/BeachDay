# OWASP: OAuth 2.0 redirects and PKCE, and tokens in browser storage

Sources (retrieved 2026-12-13 from the OWASP/CheatSheetSeries GitHub repo):
- https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html (section "Local Storage")
- https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html (password length)

## OAuth 2.0 (quoted)
- "Clients and Authorization Server must not expose URLs that forward the user's browser to arbitrary URIs obtained from a query parameter ("open redirectors") which can enable exfiltration of authorization codes and access tokens."
- "Clients have ensured that the Authorization Server supports PKCE may rely on the CSRF protection provided by PKCE."
- PKCE: "ensures that the attacker cannot redeem a stolen authorization code at the token endpoint ... without knowledge of the code_verifier." "**Note:** PKCE protects authorization codes; use sender-constrained tokens to protect access and refresh tokens."
- "The Implicit Grant (`response_type=token`) is **deprecated**". "Clients **must** use the Authorization Code Grant with PKCE".
- "Refresh tokens are sender-constrained (using DPoP or mTLS) or use refresh token rotation (issuing new refresh tokens and invalidating old ones immediately to detect replay attempts)."
- "Authorization Servers must not allow redirect URIs that use the "http" scheme except for native clients that use Loopback Interface Redirection."

## Local storage (quoted, HTML5 cheat sheet)
- "A single Cross Site Scripting can be used to steal all the data in these objects, so again it's recommended not to store sensitive information in local storage."
- "Do not store session identifiers in local storage as the data is always accessible by JavaScript. Cookies can mitigate this risk using the `httpOnly` flag."
- "Use the object sessionStorage instead of localStorage if persistent storage is not needed."
- "every object is shared within an origin ... Avoid hosting multiple applications on the same origin".

## Password length (quoted, Authentication cheat sheet)
- "If MFA is enabled passwords **shorter than 8 characters** are considered to be weak". "If MFA is not enabled passwords **shorter than 15 characters** are considered to be weak" (citing NIST SP 800-63B).
- "Block common and previously breached passwords".

## The PKCE limit that matters for Beach Day
PKCE stops a third party who *steals* a code. It does not help when the attacker *starts* the flow: the attacker holds the verifier, sends the victim the authorize link (or triggers a password-reset email) with `redirect_to` pointing at a page the attacker controls, and redeems the code there. So every URL in the Supabase redirect allow-list must be a page only we control. This is why the deploy-preview wildcard is refused (`supabase-auth-security-facts.md`, `../examples/05-redirect-allowlist.test.ts`).

## How Beach Day applies them (D6)
- PKCE everywhere (`flowType: "pkce"`); never the implicit default.
- No open redirector in our app: after `/auth/callback`, navigate only to a fixed internal path (for example `/` or `/console`), never to a URL taken from the query string.
- The session (access + refresh token) sits in `localStorage`, against OWASP's general advice. Accepted trade-off, with the CSP controls in `docs/security/threat-model.md` §5. Supabase uses refresh-token rotation with reuse detection (`supabase-auth-security-facts.md`), which is OWASP's listed alternative to sender-constrained refresh tokens.
- The site hosts one app per origin; the console is the same app, so there is no other app sharing its `localStorage`.
