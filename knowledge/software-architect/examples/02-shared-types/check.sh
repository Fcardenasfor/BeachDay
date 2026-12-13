#!/usr/bin/env bash
# Proves the strict options do their job: the good files compile and bad.ts fails with the two expected errors.
set -euo pipefail
cd "$(dirname "$0")"
TSC="${TSC:-../../../node_modules/.bin/tsc}"
"$TSC" -p tsconfig.json --allowImportingTsExtensions
echo "PASS good files compile"
out=$("$TSC" --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --verbatimModuleSyntax \
  --module ESNext --moduleResolution Bundler --target ES2023 --noEmit --allowImportingTsExtensions --ignoreConfig --types '' bad.ts 2>&1 || true)
echo "$out" | grep -q "TS2532\|TS18048" && echo "PASS rows[0] rejected (possibly undefined)"
echo "$out" | grep -q "TS2375" && echo "PASS explicit undefined rejected (exactOptionalPropertyTypes)"
n=$(echo "$out" | grep -c "error TS" || true); [ "$n" -eq 2 ] || { echo "FAIL expected 2 errors, got $n"; echo "$out"; exit 1; }
echo "PASS exactly 2 errors in bad.ts"
