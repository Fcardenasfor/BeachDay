-- Local stand-ins for the parts of a Supabase project that 01-profiles.sql relies on.
-- NOT part of the migration: a real Supabase project already has all of this.
-- auth.uid() mirrors Supabase's definition: the `sub` of the JSON in the `request.jwt.claims`
-- setting, which the Data API sets from the caller's verified access token.
-- Sources: knowledge/supabase-auth-engineer/docs/row-level-security.md (auth.uid()),
--          knowledge/supabase-auth-engineer/docs/api-keys.md (key → Postgres role table).

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin noinherit; end if;
end $$;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  raw_app_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function auth.uid() returns uuid
language sql stable
as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated;

-- Simulate the Data API switching to the caller's role with their claims (one transaction-local call).
create or replace function public.test_act_as(p_role text, p_sub uuid) returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_sub is null then '{"role":"anon"}' else json_build_object('sub', p_sub, 'role', p_role)::text end, false);
  execute format('set role %I', p_role);
end $$;
