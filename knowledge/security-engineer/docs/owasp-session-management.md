# OWASP Session Management: the console session cookie

Source: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html (retrieved 2026-12-13).

## Key rules (copied)
- "Session identifiers must have at least `64 bits` of entropy". "If you need to create your own sessionID, use a cryptographically secure pseudorandom number generator (CSPRNG) with a size of at least 128 bits".
- For stored tokens: "Generate the token ... using a CSPRNG with at least 128 bits of entropy; prefer 160 bits or more".
- `Secure`: "This session protection mechanism is mandatory". `HttpOnly`: "mandatory to prevent session ID stealing through XSS attacks".
- `SameSite`: "`SameSite=Strict` excludes cross-site requests". "Treat `SameSite` as defense in depth against CSRF", not as the only defence.
- `__Host-` prefix: "the cookie must be set with `Secure`, must not have a `Domain` attribute, and must use `Path=/`. ... **Recommended for session IDs.**"
- "Renew the Session ID After Any Privilege Level Change": after login, issue a fresh cookie.
- Timeouts: "Common idle timeouts ranges are 2-5 minutes for high-value applications and 15-30 minutes for low risk applications." "All sessions should implement an absolute timeout, regardless of session activity."
- "Document the inactivity and absolute timeouts the application uses" (ASVS 5.0 V7.1).

## Beach Day design (stateless, Netlify Free: no session database needed)
- Cookie: `__Host-bd_session=<payload>.<HMAC-SHA256>`, with `Secure; HttpOnly; SameSite=Strict; Path=/`.
- Payload: `{sid: 160-bit random, iat, exp}`, base64url encoded and signed with `SESSION_SECRET` (an env var of 32 random bytes or more).
- **Idle timeout 30 min** (sliding: re-issue on activity). **Absolute timeout 8 h.** The console can commit to `main` (D3), so it is high value. 30 min idle is the top of OWASP's "low risk" range, accepted by the lead for a single-user tool. Record this in an ADR.
- **Revocation:** rotating `SESSION_SECRET` logs everyone out. The `sid` also allows a deny-list in Netlify Blobs if ever needed.
- [`../examples/02-session-and-csrf.test.ts`](../examples/02-session-and-csrf.test.ts) runs this.
