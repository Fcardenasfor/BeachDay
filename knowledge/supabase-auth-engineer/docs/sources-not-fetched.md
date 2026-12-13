# Sources not fetched or only partly read (2026-12-13)

Sources: this file lists gaps. Re-check these official pages when the network allows: https://supabase.com/docs and https://developers.google.com/identity.

- **supabase.com and developers.google.com directly:** blocked by this sandbox's network policy (HTTP 403 from the proxy). Supabase guides were read from the docs repo on raw.githubusercontent.com (`supabase/supabase/master/apps/docs/content/...`); the Supabase Google page and the two Google pages were fetched with Firecrawl.
- **Supabase MCP `search_docs`:** the Supabase MCP server failed to connect in this session (proxy refused the tunnel). Not used. No project tool was called.
- **supabase-js reference pages** (https://supabase.com/docs/reference/javascript/auth-signup etc.): the spec YAML only points at TSDoc; the method text was read from the installed library 2.120.0 instead. Re-check when upgrading the pin.
- **Google "Setting up OAuth consent screen" / branding and verification pages:** not fetched. The consent screen is a lead decision (decisions.md "Still open" 4).
- **Unverified:** whether Google enforces "Authorized JavaScript origins" for the redirect-based flow through Supabase (see `google-oauth-client-setup.md`).
- **Not read:** Supabase "Securing your API" (grants vs RLS details), "Rotate a leaked or compromised API key", "Migrating to new API keys", "Custom SMTP". The SMTP sender is open (decisions.md "Still open" 4); `supabase-auth-engineer` should fetch "Custom SMTP" before writing the runbook's email section.
