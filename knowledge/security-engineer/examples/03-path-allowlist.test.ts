// Example 3: allow-list and normalise file paths in a proposed change, and secret-scan its content,
// before anything reaches GitHub. Updated 2026-12-13 for D6: supabase/** and src/auth/** are denied
// (console agents can't change RLS, the role model or the browser auth code), scripts/** is denied,
// limits match docs/04 §4.4 (10 files), and the scan rejects sb_secret_ and legacy Supabase JWT keys.
// Run: node --experimental-strip-types --test 03-path-allowlist.test.ts
// OWASP Input Validation: allow-list, reject (don't strip) control characters, match the whole value.
import { test } from "node:test";
import assert from "node:assert/strict";
import { posix } from "node:path";

const ALLOW = [/^src\//, /^public\//, /^data\//, /^tests\//, /^docs\//, /^index\.html$/];
// Deny wins over allow, and is checked case-insensitively so "SRC/Auth/x" can't slip past "src/auth/".
const DENY = [
  /^\.claude\//, /^\.github\//, /^netlify\//, /^netlify\.toml$/, /^public\/_headers$/, /^public\/_redirects$/,
  /^scripts\//, /^supabase\//, /^src\/auth\//,
  /^package\.json$/, /(^|\/)package-lock\.json$/, /(^|\/)(pnpm-lock\.yaml|yarn\.lock|npm-shrinkwrap\.json)$/,
  /(^|\/)\.env/, /\.(pem|key|p12|pfx|crt)$/,
];
const MAX_FILES = 10, MAX_BYTES = 200_000;

export type Verdict = { ok: true; path: string } | { ok: false; reason: string };
export function checkPath(raw: string): Verdict {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 200) return { ok: false, reason: "length" };
  if (/[\u0000-\u001f\u007f\\%]/.test(raw)) return { ok: false, reason: "control character, backslash or percent-encoding" };
  if (raw !== raw.normalize("NFC")) return { ok: false, reason: "not NFC-normalised" };
  if (raw.startsWith("/") || /^[a-z]+:/i.test(raw)) return { ok: false, reason: "absolute path" };
  const norm = posix.normalize(raw);
  if (norm !== raw || norm.split("/").some((s) => s === ".." || s === "." || s === "")) return { ok: false, reason: "non-canonical path" };
  if (DENY.some((d) => d.test(norm) || d.test(norm.toLowerCase()))) return { ok: false, reason: "protected path" };
  if (!ALLOW.some((a) => a.test(norm))) return { ok: false, reason: "outside allow-list" };
  return { ok: true, path: norm };
}

// Secret scan (docs/04 §4.4, skill web-agent-security). Reject, never redact.
const SECRET_PATTERNS: [string, RegExp][] = [
  ["anthropic key", /sk-ant-/], ["github token", /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/], ["github fine-grained PAT", /github_pat_/],
  ["supabase secret key", /sb_secret_/], ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/], ["aws key id", /\bAKIA[0-9A-Z]{16}\b/],
  ["secret-looking assignment", /\b[\w-]*(secret|token|password|passwd|api_?key)[\w-]*["']?\s*[:=]\s*["'][A-Za-z0-9_\-+/=.]{24,}["']/i],
];
const JWT = /\beyJ[A-Za-z0-9_-]{5,}\.eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g;
export function secretFindings(content: string): string[] {
  const found = SECRET_PATTERNS.filter(([, re]) => re.test(content)).map(([name]) => name);
  // Any JWT in a proposal is a leak: a legacy anon/service_role key (iss "supabase") or a user's access token.
  if (JWT.test(content)) found.push("jwt");
  JWT.lastIndex = 0;
  return found;
}

export function checkProposal(files: { path: string; content: string }[]): string[] {
  const errs: string[] = [];
  if (files.length === 0 || files.length > MAX_FILES) errs.push(`1-${MAX_FILES} files`);
  if (new Set(files.map((f) => f.path.toLowerCase())).size !== files.length) errs.push("duplicate path");
  for (const f of files) {
    const v = checkPath(f.path); if (!v.ok) errs.push(`${f.path}: ${v.reason}`);
    if (Buffer.byteLength(f.content) > MAX_BYTES) errs.push(`${f.path}: too large`);
    for (const s of secretFindings(f.content)) errs.push(`${f.path}: secret (${s})`);
  }
  return errs;
}

test("allowed paths pass", () => {
  for (const p of ["src/scoring/config.ts", "src/console/Chat.tsx", "docs/plan/2026-12-13.md", "public/icons/icon-192.png", "data/beaches.json", "index.html"]) assert.deepEqual(checkPath(p), { ok: true, path: p });
});
test("protected and traversal paths are rejected", () => {
  const cases: [string, string][] = [
    [".claude/agents/orchestrator.md", "protected path"], ["netlify/functions/approve.mts", "protected path"],
    ["netlify/functions/_lib/auth/guard.mts", "protected path"], ["netlify/functions/_lib/security/paths.mts", "protected path"],
    ["netlify.toml", "protected path"], ["public/_headers", "protected path"], ["public/_redirects", "protected path"], ["src/.env.local", "protected path"],
    ["supabase/migrations/20261213_profiles.sql", "protected path"], ["src/auth/client.ts", "protected path"],
    ["src/Auth/client.ts", "protected path"], ["SRC/auth/client.ts", "protected path"], ["scripts/build-agents.mjs", "protected path"],
    ["package.json", "protected path"], ["package-lock.json", "protected path"], ["src/certs/dev.pem", "protected path"],
    ["src/../.claude/agents/x.md", "non-canonical path"], ["src//a.ts", "non-canonical path"], ["./src/a.ts", "non-canonical path"],
    ["/etc/passwd", "absolute path"], ["src\\a.ts", "control character, backslash or percent-encoding"],
    ["src/a\u0000.ts", "control character, backslash or percent-encoding"], ["src/%2e%2e/netlify.toml", "control character, backslash or percent-encoding"],
    ["src/cafe\u0301.ts", "not NFC-normalised"], ["README.md", "outside allow-list"], ["knowledge/README.md", "outside allow-list"],
    [".github/workflows/ci.yml", "protected path"],
  ];
  for (const [p, reason] of cases) assert.deepEqual(checkPath(p), { ok: false, reason }, p);
});
test("proposal-level limits", () => {
  assert.deepEqual(checkProposal([{ path: "src/a.ts", content: "x" }]), []);
  assert.ok(checkProposal([{ path: "src/a.ts", content: "x" }, { path: "src/a.ts", content: "y" }]).includes("duplicate path"));
  assert.ok(checkProposal([{ path: "src/a.ts", content: "x".repeat(MAX_BYTES + 1) }])[0]!.endsWith("too large"));
  assert.ok(checkProposal(Array.from({ length: MAX_FILES + 1 }, (_, i) => ({ path: `src/f${i}.ts`, content: "x" }))).includes(`1-${MAX_FILES} files`));
});
test("secret scan rejects keys and tokens (synthetic values only)", () => {
  const legacyKey = `${Buffer.from('{"alg":"HS256"}').toString("base64url")}.${Buffer.from('{"iss":"supabase","role":"service_role"}').toString("base64url")}.sig`;
  const leaks: [string, string][] = [
    ["const k = 'sk-ant-TESTONLY'", "anthropic key"], ["sb_secret_TESTONLY000", "supabase secret key"],
    ["github_pat_TESTONLY", "github fine-grained PAT"], ["ghp_" + "A".repeat(36), "github token"],
    ["-----BEGIN EC PRIVATE KEY-----", "private key"], ["AKIA" + "A".repeat(16), "aws key id"],
    [`SUPABASE_KEY="${legacyKey}"`, "jwt"], ['const apiKey = "Zm9vYmFyYmF6cXV4cXV1eHF1dXhxdXV4"', "secret-looking assignment"],
  ];
  for (const [content, kind] of leaks) assert.ok(secretFindings(content).includes(kind), `${kind}: ${content}`);
  // Public values are fine: the publishable key is public by design (D6), and ordinary code passes.
  assert.deepEqual(secretFindings("VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_TESTONLY"), []);
  assert.deepEqual(secretFindings("export const MAX_WIND_MPH = 25; // token bucket"), []);
  assert.ok(checkProposal([{ path: "src/a.ts", content: "sb_secret_TESTONLY" }]).includes("src/a.ts: secret (supabase secret key)"));
});
