// Example 3: allow-list and normalise file paths in a proposed change before anything reaches GitHub.
// Run: node --experimental-strip-types --test 03-path-allowlist.test.ts
// OWASP Input Validation: allow-list, reject (don't strip) control characters, match the whole value.
// Beach Day rule (CLAUDE.md): the Agent Console can never write .claude/**.
import { test } from "node:test";
import assert from "node:assert/strict";
import { posix } from "node:path";

const ALLOW = [/^src\//, /^public\//, /^tests\//, /^docs\//, /^knowledge\//, /^scripts\//, /^index\.html$/];
const DENY = [/^\.claude\//, /^\.github\//, /^netlify\//, /^netlify\.toml$/, /^public\/_headers$/, /^package(-lock)?\.json$/, /(^|\/)\.env/];
const MAX_FILES = 20, MAX_BYTES = 200_000;

export type Verdict = { ok: true; path: string } | { ok: false; reason: string };
export function checkPath(raw: string): Verdict {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 200) return { ok: false, reason: "length" };
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return { ok: false, reason: "control character or backslash" };
  if (raw !== raw.normalize("NFC")) return { ok: false, reason: "not NFC-normalised" };
  if (raw.startsWith("/") || /^[a-z]+:/i.test(raw)) return { ok: false, reason: "absolute path" };
  const norm = posix.normalize(raw);
  if (norm !== raw || norm.split("/").some((s) => s === ".." || s === "." || s === "")) return { ok: false, reason: "non-canonical path" };
  if (DENY.some((d) => d.test(norm))) return { ok: false, reason: "protected path" };
  if (!ALLOW.some((a) => a.test(norm))) return { ok: false, reason: "outside allow-list" };
  return { ok: true, path: norm };
}
export function checkProposal(files: { path: string; content: string }[]): string[] {
  const errs: string[] = [];
  if (files.length === 0 || files.length > MAX_FILES) errs.push(`1-${MAX_FILES} files`);
  if (new Set(files.map((f) => f.path)).size !== files.length) errs.push("duplicate path");
  for (const f of files) {
    const v = checkPath(f.path); if (!v.ok) errs.push(`${f.path}: ${v.reason}`);
    if (Buffer.byteLength(f.content) > MAX_BYTES) errs.push(`${f.path}: too large`);
  }
  return errs;
}

test("allowed paths pass", () => {
  for (const p of ["src/scoring/config.ts", "docs/plan/2026-12-13.md", "public/icons/icon-192.png", "index.html"]) assert.deepEqual(checkPath(p), { ok: true, path: p });
});
test("protected and traversal paths are rejected", () => {
  const cases: [string, string][] = [
    [".claude/agents/orchestrator.md", "protected path"], ["netlify/functions/approve.mts", "protected path"],
    ["netlify.toml", "protected path"], ["public/_headers", "protected path"], ["src/.env.local", "protected path"],
    ["src/../.claude/agents/x.md", "non-canonical path"], ["src//a.ts", "non-canonical path"], ["./src/a.ts", "non-canonical path"],
    ["/etc/passwd", "absolute path"], ["src\\a.ts", "control character or backslash"], ["src/a\u0000.ts", "control character or backslash"],
    ["src/café.ts", "not NFC-normalised"], ["README.md", "outside allow-list"], [".github/workflows/ci.yml", "protected path"],
  ];
  for (const [p, reason] of cases) assert.deepEqual(checkPath(p), { ok: false, reason }, p);
});
test("proposal-level limits", () => {
  assert.deepEqual(checkProposal([{ path: "src/a.ts", content: "x" }]), []);
  assert.ok(checkProposal([{ path: "src/a.ts", content: "x" }, { path: "src/a.ts", content: "y" }]).includes("duplicate path"));
  assert.ok(checkProposal([{ path: "src/a.ts", content: "x".repeat(MAX_BYTES + 1) }])[0]!.endsWith("too large"));
});
