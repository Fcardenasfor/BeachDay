-- Tests for 01-profiles.sql. Each "-- TEST:" chunk must succeed; any failed check raises an exception.
-- Run by run-pglite.ts (PGlite, always) and run-postgres.sh (a throwaway Postgres 16, when installed).

-- SETUP
create function public.test_expect_error(p_sql text, p_state text) returns void
language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected SQLSTATE % but the statement succeeded: %', p_state, p_sql using errcode = 'P0002';
exception when others then
  if sqlstate <> p_state then
    raise exception 'expected SQLSTATE %, got % (%) for: %', p_state, sqlstate, sqlerrm, p_sql;
  end if;
end $$;
create function public.test_assert(p_ok boolean, p_msg text) returns void
language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception 'assertion failed: %', p_msg; end if;
end $$;

-- TEST: the trigger creates a profile with role 'user' for every new auth user
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'user-a@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'user-b@example.test');
select public.test_assert((select count(*) from public.profiles where role = 'user') = 2, 'two user rows');

-- TEST: role in raw_user_meta_data at sign-up has no effect
insert into auth.users (id, email, raw_user_meta_data) values
  ('33333333-3333-4333-8333-333333333333', 'user-c@example.test', '{"role":"super_admin"}');
select public.test_assert((select role from public.profiles where id = '33333333-3333-4333-8333-333333333333') = 'user',
  'metadata must not grant super_admin');

-- TEST: changing raw_user_meta_data later has no effect either
update auth.users set raw_user_meta_data = '{"role":"super_admin"}' where id = '22222222-2222-4222-8222-222222222222';
select public.test_assert((select role from public.profiles where id = '22222222-2222-4222-8222-222222222222') = 'user',
  'metadata update must not grant super_admin');

-- TEST: runbook step - the lead promotes the first super_admin in the SQL editor (runs as postgres)
update public.profiles set role = 'super_admin' where id = '11111111-1111-4111-8111-111111111111';
select public.test_assert((select role from public.profiles where id = '11111111-1111-4111-8111-111111111111') = 'super_admin',
  'promotion by the database owner works');

-- TEST: the check constraint rejects unknown roles
select public.test_expect_error(
  $q$update public.profiles set role = 'admin' where id = '22222222-2222-4222-8222-222222222222'$q$, '23514');

-- TEST: a signed-in user reads only their own row
select public.test_act_as('authenticated', '22222222-2222-4222-8222-222222222222');
select public.test_assert((select count(*) from public.profiles) = 1, 'exactly one visible row');
select public.test_assert((select role from public.profiles) = 'user', 'own role visible');
select public.test_assert(not exists (select 1 from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  'cannot see another user''s row');
reset role;

-- TEST: a signed-in user cannot change their own role
select public.test_act_as('authenticated', '22222222-2222-4222-8222-222222222222');
select public.test_expect_error(
  $q$update public.profiles set role = 'super_admin' where id = '22222222-2222-4222-8222-222222222222'$q$, '42501');
reset role;
select public.test_assert((select role from public.profiles where id = '22222222-2222-4222-8222-222222222222') = 'user', 'role unchanged');

-- TEST: a signed-in user cannot insert a profile (not even for a new id)
select public.test_act_as('authenticated', '22222222-2222-4222-8222-222222222222');
select public.test_expect_error(
  $q$insert into public.profiles (id, role) values ('44444444-4444-4444-8444-444444444444', 'super_admin')$q$, '42501');
reset role;

-- TEST: a signed-in user cannot delete a profile
select public.test_act_as('authenticated', '22222222-2222-4222-8222-222222222222');
select public.test_expect_error(
  $q$delete from public.profiles where id = '22222222-2222-4222-8222-222222222222'$q$, '42501');
reset role;
select public.test_assert((select count(*) from public.profiles) = 3, 'nothing deleted');

-- TEST: anon (publishable key, no user token) cannot read profiles at all
select public.test_act_as('anon', null);
select public.test_expect_error($q$select role from public.profiles$q$, '42501');
reset role;

-- TEST: the super_admin's own lookup returns super_admin (what the function guard reads)
select public.test_act_as('authenticated', '11111111-1111-4111-8111-111111111111');
select public.test_assert((select role from public.profiles) = 'super_admin', 'guard lookup sees super_admin');
reset role;

-- TEST: deleting the auth user cascades to the profile
delete from auth.users where id = '33333333-3333-4333-8333-333333333333';
select public.test_assert(not exists (select 1 from public.profiles where id = '33333333-3333-4333-8333-333333333333'),
  'on delete cascade');

-- TEST: catalog - RLS on, only a SELECT policy, trigger function is security definer with empty search_path
select public.test_assert((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS enabled');
select public.test_assert((select count(*) from pg_policies where schemaname = 'public' and tablename = 'profiles') = 1, 'one policy');
select public.test_assert((select cmd from pg_policies where schemaname = 'public' and tablename = 'profiles') = 'SELECT', 'select only');
select public.test_assert((select prosecdef from pg_proc where oid = 'public.handle_new_user'::regproc), 'security definer');
select public.test_assert((select proconfig from pg_proc where oid = 'public.handle_new_user'::regproc)::text in ('{search_path=""}', '{"search_path=\"\""}'),
  'search_path is empty: ' || (select proconfig from pg_proc where oid = 'public.handle_new_user'::regproc)::text);
select public.test_assert(not has_table_privilege('authenticated', 'public.profiles', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.profiles', 'INSERT')
  and not has_table_privilege('authenticated', 'public.profiles', 'DELETE')
  and not has_table_privilege('anon', 'public.profiles', 'SELECT'), 'grants are select-only for authenticated');
