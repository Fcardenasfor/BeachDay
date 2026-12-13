# Email and password sign-up, sign-in and password reset

Sources (retrieved 2026-12-13, read from the docs repo because supabase.com is blocked here):
- https://supabase.com/docs/guides/auth/passwords (raw: https://raw.githubusercontent.com/supabase/supabase/master/apps/docs/content/guides/auth/passwords.mdx)
- https://supabase.com/docs/guides/auth/password-security (raw: .../content/guides/auth/password-security.mdx)
- https://supabase.com/docs/guides/auth/general-configuration (raw: .../content/guides/auth/general-configuration.mdx)

## Email confirmation (quoted)
- "Email authentication is enabled by default."
- "You can configure whether users need to verify their email to sign in. On hosted Supabase projects, this is true by default."
- "**Confirm Email**: Users will need to confirm their email address before signing in for the first time."

## Flows (quoted)
- "There are two possible flows for email signup: implicit flow and PKCE flow. ... If you're using client-only code, the default flow depends upon the client library. The implicit flow is the default in JavaScript and Dart". → Beach Day sets `flowType: 'pkce'` explicitly (proved in `../examples/03-supabase-js-auth.test.ts`).
- Sign-up redirect: "You can optionally specify a URL to redirect to after the user clicks the confirmation link. This URL must be configured as a Redirect URL".

## Password reset (quoted)
- "To prevent user enumeration, `resetPasswordForEmail()` doesn't reveal whether an account exists for the given email address. When no user is associated with the address, Supabase Auth won't send an email, though the method still returns without an error."
- Step 1: "Specify the redirect URL, which should point to the URL of a **change password** page. This URL needs to be configured in your redirect URLs."
- Then: "Once you have a session, collect the user's new password and call `updateUser` to update their password." `await supabase.auth.updateUser({ password: 'new_password' })`

## Password strength (quoted)
- "Set a large minimum password length. Anything less than 8 characters is not recommended."
- "Prevent the use of leaked passwords. Supabase Auth uses the open-source HaveIBeenPwned.org Pwned Passwords API". "Leaked password protection is available on the Pro Plan and above." (Supabase plan is open: decisions.md "Still open" 4.)

## Beach Day rules
- Copy never reveals whether an email has an account (sign-up, sign-in errors and reset all use neutral wording). The library errors are already non-distinguishing (`supabase-js-auth-reference.md`).
- Reset: `resetPasswordForEmail(email, { redirectTo: <site>/auth/reset })`, then on that page `updateUser({ password })`.
