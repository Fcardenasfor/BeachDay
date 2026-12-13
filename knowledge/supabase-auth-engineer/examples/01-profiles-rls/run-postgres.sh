#!/usr/bin/env bash
# Example 1b: the same migration and tests on a throwaway native Postgres server (16+), if one is installed.
# Run: bash run-postgres.sh     Exit 0 = all tests passed. Exit 3 = no Postgres server binaries (skipped).
# The cluster lives in a temp dir, listens only on a Unix socket there, and is deleted afterwards.
set -euo pipefail
cd "$(dirname "$0")"
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)
if [ -z "$BIN" ] && command -v initdb >/dev/null; then BIN=$(dirname "$(command -v initdb)"); fi
[ -n "$BIN" ] && [ -x "$BIN/initdb" ] && [ -x "$BIN/pg_ctl" ] || { echo "SKIP no Postgres server binaries"; exit 3; }
command -v psql >/dev/null || { echo "SKIP no psql"; exit 3; }

TMP=$(mktemp -d); as_pg=()
if [ "$(id -u)" = 0 ]; then chown postgres "$TMP"; as_pg=(runuser -u postgres --); fi   # initdb refuses to run as root
cleanup() { "${as_pg[@]}" "$BIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
"${as_pg[@]}" "$BIN/initdb" -D "$TMP/data" -A trust -U postgres >/dev/null
"${as_pg[@]}" "$BIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null

PSQL=(psql -h "$TMP" -U postgres -d postgres -X -q -v ON_ERROR_STOP=1)
"${PSQL[@]}" -f 00-supabase-stubs.sql -f 01-profiles.sql >/dev/null
n=0
# Split 02-rls-tests.sql on "-- TEST: " markers and run each chunk, like run-pglite.ts.
awk -v dir="$TMP" '/^-- TEST: /{n++} {print > (dir "/chunk" sprintf("%02d", n) ".sql")}' 02-rls-tests.sql
for f in "$TMP"/chunk*.sql; do
  name=$(sed -n 's/^-- TEST: //p' "$f" | head -1)
  "${PSQL[@]}" -f "$f" >/dev/null 2>"$TMP/err" || { echo "FAIL ${name:-setup}"; sed 's/^/     /' "$TMP/err"; exit 1; }
  [ -n "$name" ] && { echo "PASS $name"; n=$((n+1)); }
done
echo "$n/$n RLS tests passed on $("${PSQL[@]}" -Atc 'select split_part(version(), '"' ('"', 1)') (native server)"
