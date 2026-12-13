#!/usr/bin/env bash
# Runs every runnable worked example in knowledge/*/examples and prints a pass/fail table.
# Usage: cd knowledge && npm install && npm run verify      (no API keys or network needed)
set -uo pipefail
cd "$(dirname "$0")"
export NODE_NO_WARNINGS=1
pass=0; fail=0; failed=()

run() { # run <label> <dir> <command...>
  local label="$1" dir="$2"; shift 2
  if (cd "$dir" && "$@") >"/tmp/kv.$$.log" 2>&1; then
    printf 'PASS  %s\n' "$label"; pass=$((pass+1))
  else
    printf 'FAIL  %s\n' "$label"; sed 's/^/      /' "/tmp/kv.$$.log" | tail -25; fail=$((fail+1)); failed+=("$label")
  fi
}
TS="node --experimental-strip-types"

run "open-meteo-integration 01 build URLs"          open-meteo-integration/examples $TS 01-build-urls.ts
run "open-meteo-integration 02 parse + merge (zod)" open-meteo-integration/examples $TS 02-parse-and-merge.ts
run "open-meteo-integration 03 network-first cache" open-meteo-integration/examples $TS 03-network-first-cache.ts
run "beach-scoring-analyst 01 gates + verdict"      beach-scoring-analyst/examples $TS --test 01-gates-and-verdict.test.ts
run "beach-scoring-analyst 02 score real fixture"   beach-scoring-analyst/examples $TS 02-score-real-fixture.ts
run "pwa-mobile-engineer 01 manifest"               pwa-mobile-engineer/examples $TS 01-validate-manifest.ts
run "pwa-mobile-engineer 02 offline (Chromium)"     pwa-mobile-engineer/examples node 02-offline.e2e.mjs
run "pwa-mobile-engineer 03 install UI decision"    pwa-mobile-engineer/examples $TS 03-install-ui-decision.ts
run "frontend-engineer 03 axe + a11y (Chromium)"    frontend-engineer/examples node 03-a11y.e2e.mjs
run "ui-designer 02 token contrast"                 ui-designer-apple-liquid-glass/examples $TS 02-check-contrast.ts
run "ux-designer 03 UI copy rules"                  ux-designer-apple-hig/examples $TS 03-check-ui-copy.ts
run "security-engineer 01 scrypt (superseded, D6)"  security-engineer/examples/superseded $TS --test 01-password-hash.test.ts
run "security-engineer 02 session+CSRF (superseded)" security-engineer/examples/superseded $TS --test 02-session-and-csrf.test.ts
run "security-engineer 03 path allow-list + secrets" security-engineer/examples $TS --test 03-path-allowlist.test.ts
run "security-engineer 04 JWKS cache + role gate"   security-engineer/examples $TS --test 04-jwks-cache-and-role.test.ts
run "security-engineer 05 redirect allow-list"      security-engineer/examples $TS --test 05-redirect-allowlist.test.ts
run "agent-console-engineer 01 tool loop (SDK)"     agent-console-engineer/examples $TS --test 01-tool-loop.test.ts
run "agent-console-engineer 02 atomic commit"       agent-console-engineer/examples $TS --test 02-atomic-commit.test.ts
run "agent-console-engineer 03 SSE relay"           agent-console-engineer/examples $TS --test 03-sse-relay.test.ts
run "netlify-engineer 01 netlify.toml"              netlify-engineer/examples $TS 01-check-netlify-toml.ts
run "netlify-engineer 02 function (tsc + call)"     netlify-engineer/examples $TS 02-run-function.ts
run "netlify-engineer 03 Blobs conditional writes"  netlify-engineer/examples $TS 03-blobs-conditional-writes.ts
run "qa-engineer 01 Playwright e2e"                 qa-engineer/examples/01-e2e npx playwright test --trace off --reporter=line
run "qa-engineer 02 Vitest gates"                   . npx vitest run qa-engineer/examples/02-vitest
run "qa-engineer 03 auth e2e (Playwright)"          qa-engineer/examples/03-auth-e2e npx playwright test --trace off --reporter=line
run "software-architect 02 strict shared types"     software-architect/examples/02-shared-types bash check.sh
run "supabase-auth-engineer 01 profiles + RLS (PGlite)" supabase-auth-engineer/examples/01-profiles-rls $TS run-pglite.ts
if ls -d /usr/lib/postgresql/*/bin >/dev/null 2>&1 || command -v initdb >/dev/null; then
  run "supabase-auth-engineer 01 profiles + RLS (Postgres)" supabase-auth-engineer/examples/01-profiles-rls bash run-postgres.sh
else
  echo "SKIP  supabase-auth-engineer 01 on a native Postgres server (not installed; PGlite run above still counts)"
fi
run "supabase-auth-engineer 02 function auth guard"  supabase-auth-engineer/examples/02-auth-guard $TS --test 02-auth-guard.test.ts
run "supabase-auth-engineer 03 supabase-js auth calls" supabase-auth-engineer/examples $TS --test 03-supabase-js-auth.test.ts
run "supabase-auth-engineer 02+03 strict tsc"         supabase-auth-engineer/examples npx tsc -p tsconfig.json
run "orchestrator 02 plan checker"                  orchestrator/examples $TS 02-check-plan.ts
run "agent-builder 03 agent conventions"            agent-builder/examples/03-eval $TS check-agents.ts
if command -v claude >/dev/null; then
  run "agent-builder 01 validate example agent"     agent-builder/examples claude plugin validate 01-good-agent/agents
  run "agent-builder 02 validate example skill"     agent-builder/examples claude plugin validate 02-good-skill/skills
  run "repo .claude/agents validate"                ..  claude plugin validate .claude/agents
  run "repo .claude/skills validate"                ..  claude plugin validate .claude/skills
else
  echo "SKIP  claude plugin validate (Claude Code CLI not installed)"
fi
rm -f "/tmp/kv.$$.log"
echo; echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ] || { printf '  failed: %s\n' "${failed[@]}"; exit 1; }
