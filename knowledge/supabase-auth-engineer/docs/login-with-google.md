# Login with Google (Supabase side)

Source: https://supabase.com/docs/guides/auth/social-login/auth-google (now served as /docs/guides/auth/social-sign-in/auth-google; fetched with Firecrawl, page "Updated Dec 10, 2026", retrieved 2026-12-13). The raw docs-repo path `content/guides/auth/social-login/auth-google.mdx` returned 404.

## Prerequisites (quoted)
- "Prepare a Google Cloud project." Use the Google Auth Platform console to set up "Audience", "Data Access (Scopes)", "Branding and Verification".
- Scopes: "`openid` (add manually)", "`.../auth/userinfo.email` (added by default)", "`.../auth/userinfo.profile` (added by default)".
- "If you don't set this up [a custom domain], users will see `<project-id>.supabase.co` which does not inspire trust".

## Web client set-up (quoted)
1. "Create a new OAuth client ID and choose **Web application** for the application type."
2. "Under **Authorized JavaScript origins** add your application's URL." "Add `http://localhost:<port>` while developing locally. Remember to remove this when your application goes into production."
3. "Under **Authorized redirect URIs** add your Supabase project's callback URL." (shown on the Google provider page of the Dashboard; the shape is `https://<project-ref>.supabase.co/auth/v1/callback`, and locally "`http://127.0.0.1:54321/auth/v1/callback`").
4. "Click `Create` and make sure you save the Client ID and Client Secret." "Add these values to the Google provider page on the Dashboard."

## Application code (quoted)
- "call the `signInWithOAuth` method": `supabase.auth.signInWithOAuth({ provider: 'google' })`.
- "For a PKCE flow ... When calling `signInWithOAuth`, provide a `redirectTo` URL which points to a callback route. Add this URL to your redirect allowlist. If the URL isn't allowed, Supabase Auth ignores it and redirects elsewhere, usually to your Site URL."
- "In the browser, `signInWithOAuth` automatically redirects to the OAuth provider's authentication endpoint".
- "`createClient` from `@supabase/supabase-js` ... defaults to the implicit flow and stores the session in `localStorage`."

## Beach Day rules
- Browser: `createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true } })`, then `signInWithOAuth({ provider: 'google', options: { redirectTo: <site>/auth/callback } })`.
- The Google **client secret** lives only in the Supabase dashboard. It is never in our repo, Netlify env vars or the browser.
- Google's "Authorized redirect URI" is the Supabase callback, not a Netlify URL. Our own URLs go in Supabase's redirect allow-list (`pkce-and-redirect-urls.md`).
