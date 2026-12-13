# Row Level Security

Source: https://supabase.com/docs/guides/database/postgres/row-level-security (raw: https://raw.githubusercontent.com/supabase/supabase/master/apps/docs/content/guides/database/postgres/row-level-security.mdx; retrieved 2026-12-13).

## Rules (quoted)
- "A table in an exposed schema without RLS is readable and writable by any role with a grant on it. Enable RLS on every table in an exposed schema. On projects that still grant `anon` and `authenticated` by default, revoke those grants. Adding policies doesn't remove them."
- Policy shape: `to authenticated using ( (select auth.uid()) = user_id );` Wrapping in `select` "causes an `initPlan` to be run by the Postgres optimizer, which allows it to "cache" the results per-statement".
- "A policy with no `to` clause applies to `public`, a role that every role is a member of, including `anon`."
- `auth.uid()`: "Returns the ID of the user making the request." "`auth.uid()` returns `null` for any request whose JWT has no `sub` claim. That includes every `anon` request."
- "A policy condition with an `or auth.uid() is null` branch returns every row to any request without a user ID."
- `auth.jwt()`: "creating an RLS policy that relies on the `user_metadata` claim can create security issues in your application as this information can be modified by authenticated end users."
- "`raw_user_meta_data` - can be updated by the authenticated user using the `supabase.auth.updateUser()` function. It is not a good place to store authorization data."
- "Keep in mind that a JWT is not always up-to-date." (claims change only after a refresh)
- "Views bypass RLS by default because they are usually created with the `postgres` user."

## Beach Day profiles policy set (D6), proved in `../examples/01-profiles-rls/`
- `alter table public.profiles enable row level security;`
- `revoke all ... from public, anon, authenticated; grant select ... to authenticated;` (grants first, then RLS)
- One policy: `for select to authenticated using ((select auth.uid()) = id)`.
- No insert, update or delete grant or policy for `anon` or `authenticated`. Role changes happen only as the database owner (the lead in the SQL editor).
- No views over `profiles`. If one is ever needed, it must be `security_invoker` (review by `security-engineer`).
