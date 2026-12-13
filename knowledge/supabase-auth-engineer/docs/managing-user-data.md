# Managing user data: profiles table and the sign-up trigger

Source: https://supabase.com/docs/guides/auth/managing-user-data (raw: https://raw.githubusercontent.com/supabase/supabase/master/apps/docs/content/guides/auth/managing-user-data.mdx; retrieved 2026-12-13).

## Quoted
- "For security, the Auth schema is not exposed in the auto-generated API. If you want to access users data via the API, you can create your own user tables in the `public` schema."
- "Make sure to protect the table by enabling Row Level Security and only granting the necessary privileges for each role. Reference the `auth.users` table to ensure data integrity. Specify `on delete cascade` in the reference."
- "Only use primary keys as foreign key references for schemas and tables like `auth.users` which are managed by Supabase."
- "To create a row in your `public.profiles` table every time a user signs up, set up a trigger. If the trigger fails, it could block signups, so test your code thoroughly."
- Trigger function: `language plpgsql security definer set search_path = ''`, `after insert on auth.users for each row`.
- "Put the schema in front of every table, function, and type in this function that isn't built in, such as `public.profiles`. ... The trigger then fails, and every sign-up fails with `Database error saving new user`."
- "Don't insert the profile from the client after sign-up. The trigger already creates it, and the table has no insert policy". "The trigger can insert the row because the function is `security definer`: it runs as its owner. A function created in the Dashboard or by a migration is owned by `postgres`, which bypasses Row Level Security."
- The page's own example also adds an "update their own profile" policy and grants insert/update/delete to `authenticated`. **Beach Day deliberately does not** (D6): the profile holds `role`, so a self-update policy would let a user promote themselves. `../examples/01-profiles-rls/run-pglite.ts` injects that exact policy as a mutation and the suite catches it.
- Sign-up metadata: `signUp({ ..., options: { data: { first_name: 'John' } } })` lands in `raw_user_meta_data`, which the user controls. Our trigger copies nothing from it.

## First super_admin (runbook statement, run by the lead in the Supabase SQL editor)
```sql
update public.profiles set role = 'super_admin'
where id = (select id from auth.users where email = '<lead-email>');   -- placeholder, never commit a real address
```
The SQL editor runs as the database owner, so it is not subject to the `authenticated` grants. Proved by the "runbook step" test in `../examples/01-profiles-rls/02-rls-tests.sql`.
