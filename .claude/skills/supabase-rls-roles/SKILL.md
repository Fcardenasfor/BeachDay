---
name: supabase-rls-roles
description: "The Beach Day profiles table and role model for D6: public.profiles linked to auth.users, role user or super_admin, RLS with a select-own-row policy only, select-only grants, the security definer sign-up trigger, and how the first super_admin is set. Use when writing or reviewing SQL, migrations, RLS policies, role checks or their tests."
user-invocable: false
---

# Supabase RLS and roles (D6)

Proof: `knowledge/supabase-auth-engineer/examples/01-profiles-rls/` (13 SQL tests on PGlite and on a native Postgres 16, plus mutation checks). Quotes: `knowledge/supabase-auth-engineer/docs/row-level-security.md`, `managing-user-data.md`, `api-keys.md`.

## The table
- `public.profiles`: `id uuid primary key references auth.users (id) on delete cascade`, `role text not null default 'user' check (role in ('user','super_admin'))`, `created_at`, `updated_at`.
- Migration lives in `supabase/migrations/` (owned by `supabase-auth-engineer`). Start from `01-profiles.sql`.

## Access rules (all must hold)
- `alter table public.profiles enable row level security;`
- Grants before policies: `revoke all on public.profiles from public, anon, authenticated; grant select on public.profiles to authenticated;`. Supabase: "Adding policies doesn't remove them [grants]."
- Exactly one policy: `for select to authenticated using ((select auth.uid()) = id)`. Always name the role (`to authenticated`) and wrap `auth.uid()` in `select`.
- **No insert, update or delete grant or policy for `anon` or `authenticated`.** The Supabase docs' "users can update their own profile" example must not be copied here: it would let a user set their own role.
- Never `or auth.uid() is null`. Never a view over `profiles` unless it is `security_invoker` and reviewed.

## Sign-up trigger
- `public.handle_new_user()`: `language plpgsql security definer set search_path = ''`, inserts only `(id)` into `public.profiles` (schema-qualified), so role takes its default `user`. `after insert on auth.users for each row`. Revoke execute from `public, anon, authenticated`.
- **Role is never read from `raw_user_meta_data` / `user_metadata`.** Users can set that field (`signUp` `options.data`, `updateUser`). `app_metadata` is not used for roles either (ADR 0001 decides if claims ever carry the role).
- A failing trigger blocks every sign-up ("Database error saving new user"), so it stays tiny and tested.

## Changing roles
- Only the database owner changes roles: the lead in the Supabase SQL editor (runbook in `docs/06-supabase-auth.md`):
  `update public.profiles set role = 'super_admin' where id = (select id from auth.users where email = '<lead-email>');`
- No function, API route or console tool changes roles. Demotion takes effect on the next request because functions read the role every time.

## Tests that must exist (and stay green)
Trigger creates `user`; metadata at sign-up or later can't grant `super_admin`; owner promotion works; check constraint rejects other roles; a user sees only their own row; a user can't update, insert or delete; `anon` can't read; cascade on delete; catalog checks (RLS on, one SELECT policy, `prosecdef`, empty `search_path`, select-only grants). Never weaken one to get green.
