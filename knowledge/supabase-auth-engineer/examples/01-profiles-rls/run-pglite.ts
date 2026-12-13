// Example 1a: the D6 profiles migration + RLS + trigger on a real Postgres engine (PGlite, Postgres in WASM).
// Run: node --experimental-strip-types run-pglite.ts        (no network, no Supabase project)
// Loads 00-supabase-stubs.sql (local stand-ins for auth.users, auth.uid(), anon/authenticated),
// then the migration 01-profiles.sql, then every "-- TEST: " chunk of 02-rls-tests.sql.
// Then a mutation check: two classic mistakes are injected into the migration, and the suite must catch both.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const here = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
const MIGRATION = here('./01-profiles.sql');

async function runSuite(migration: string, print: boolean): Promise<{ failed: string[]; total: number; version: string }> {
  const db = new PGlite();
  await db.exec(here('./00-supabase-stubs.sql'));
  await db.exec(migration);
  const [setup, ...tests] = here('./02-rls-tests.sql').split(/^-- TEST: /m);
  await db.exec(setup!);
  const failed: string[] = [];
  for (const chunk of tests) {
    const name = chunk.slice(0, chunk.indexOf('\n'));
    try {
      await db.exec(chunk.slice(name.length));
      if (print) console.log(`PASS ${name}`);
    } catch (e) {
      failed.push(name);
      if (print) console.log(`FAIL ${name}\n     ${(e as Error).message}`);
      await db.exec('reset role');
    }
  }
  const { rows } = await db.query<{ v: string }>('select version() as v');
  await db.close();
  return { failed, total: tests.length, version: rows[0]!.v.split(' (')[0]! };
}

const good = await runSuite(MIGRATION, true);
console.log(`${good.total - good.failed.length}/${good.total} RLS tests passed on ${good.version} (PGlite)`);
if (good.failed.length) process.exit(1);

// Mutation 1: the trigger trusts user metadata for the role.
const trustsMetadata = MIGRATION.replace(
  'insert into public.profiles (id) values (new.id);',
  "insert into public.profiles (id, role) values (new.id, coalesce(new.raw_user_meta_data ->> 'role', 'user'));");
// Mutation 2: the docs' "users can update their own profile" policy plus an update grant.
const selfUpdate = MIGRATION + `
grant update on table public.profiles to authenticated;
create policy "own update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);`;
for (const [label, sql, mustFail] of [
  ['role from raw_user_meta_data', trustsMetadata, 'role in raw_user_meta_data at sign-up has no effect'],
  ['self-update policy + grant', selfUpdate, 'a signed-in user cannot change their own role'],
] as const) {
  if (sql === MIGRATION) throw new Error(`mutation "${label}" did not apply`);
  const r = await runSuite(sql, false);
  if (!r.failed.includes(mustFail)) { console.log(`FAIL mutation "${label}" was not caught: ${JSON.stringify(r.failed)}`); process.exit(1); }
  console.log(`PASS mutation "${label}" caught by: ${r.failed.join('; ')}`);
}
