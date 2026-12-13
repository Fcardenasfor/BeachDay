-- Beach Day D6: public.profiles with a protected role. This is the shape the real migration
-- (supabase/migrations/<timestamp>_profiles.sql, owned by supabase-auth-engineer) should take.
-- Sources (see knowledge/supabase-auth-engineer/docs/):
--   managing-user-data.md  (profiles table, on delete cascade, security definer trigger, set search_path = '')
--   row-level-security.md  ((select auth.uid()) = id, `to authenticated`, never trust user_metadata,
--                           "revoke those grants. Adding policies doesn't remove them.")

create table public.profiles (
  id uuid not null primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Grants first, then RLS. Clients may only SELECT; there is no insert/update/delete grant and no
-- such policy, so the role column cannot be changed by any anon or authenticated caller.
revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;

create policy "profiles: read own row"
  on public.profiles for select
  to authenticated
  using ( (select auth.uid()) = id );

-- Rows are created only by this trigger. It ignores raw_user_meta_data on purpose: users can set
-- that field themselves (signUp options.data, updateUser), so it never carries authorization data.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);  -- role takes its default, 'user'
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();
