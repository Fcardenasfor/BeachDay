# Google OAuth client set-up (Google side)

Sources (retrieved 2026-12-13 with Firecrawl; developers.google.com is blocked for direct fetch here):
- https://support.google.com/cloud/answer/15549257 ("Manage OAuth Clients", Google Cloud Platform Console Help)
- https://developers.google.com/identity/protocols/oauth2/web-server ("Using OAuth 2.0 for Web Server Applications", section "Redirect URI validation rules")

## Creating the client (quoted)
- "Navigate to the Google Auth Platform Clients page." "You will be prompted to register your application to use Google Auth if you are yet to do so. This is required before creating a client." "Click CREATE CLIENT".
- "Your application's client secret will only be shown after you create the client. Store this information in a secure place".
- Public vs private clients: "**Private Clients:** These apps, like web server applications, can securely store the client secret because they run on servers you control." "**Public Clients:** Native apps or JavaScript-based apps ... cannot securely store secrets". → Supabase Auth is the private client here; Beach Day's browser code never holds the Google secret.

## Authorized JavaScript origins (quoted)
- "JavaScript origins must use the HTTPS scheme, not plain HTTP. Localhost URIs (including localhost IP address URIs) are exempt from this rule."
- "JavaScript origins cannot contain the path component." "... cannot contain certain characters including: Wildcard characters ('*')".
- "If you send a request to a Google OAuth 2.0 endpoint from an unregistered JavaScript origin, you will receive an `origin_mismatch` error."

## Authorized redirect URIs (quoted)
- "Redirect URIs must use the HTTPS scheme, not plain HTTP. Localhost URIs ... are exempt".
- "Redirect URIs cannot contain a path traversal", "cannot contain open redirects", "cannot contain the fragment component", "cannot contain ... Wildcard characters ('*')".
- "The value must exactly match one of the authorized redirect URIs for the OAuth 2.0 client ... If this value doesn't match ... you will get a `redirect_uri_mismatch` error. Note that the `http` or `https` scheme, case, and trailing slash ('`/`') must all match."

## Beach Day consequences
- Authorized redirect URI: exactly `https://<project-ref>.supabase.co/auth/v1/callback` (one entry; no wildcard is possible or needed).
- Authorized JavaScript origins: the production origin only. Google forbids wildcards, so Netlify deploy-preview origins can't be listed there. That is fine for the redirect flow, where Google redirects back to Supabase, not to our origin. **Unverified:** whether Google enforces JavaScript origins at all for the server-side redirect flow; re-check if `origin_mismatch` appears on a preview.
- Consent screen (app name, support email, publishing status) is open for the lead: decisions.md "Still open" 4.
