// Example 5: the Supabase Auth redirect allow-list policy for Beach Day (D6; decision S1 / Q2 in
// docs/security/threat-model.md §4: deploy previews get NO auth against the production project).
// Part A models how the Supabase Auth server matches redirect URLs: gobwas/glob compiled with separators
// '.' and '/', matched against the WHOLE URL string (supabase/auth internal/utilities/request.go,
// IsRedirectURLValid). The oracle rows were produced by running the real Go library (gobwas/glob v0.2.3)
// on 2026-12-13; see ../docs/supabase-auth-security-facts.md §1. The model handles only literals, `*`, `**`, `?`.
// Part B is the policy check to run on the list the lead types into the Supabase dashboard (docs/06 §4).
// Run: node --experimental-strip-types --test 05-redirect-allowlist.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";

// ---- Part A: model of gobwas/glob with separators '.' and '/' ------------------------------------------
export function globToRegExp(pattern: string): RegExp {
  if (/[[\]{}\\]/.test(pattern)) throw new Error("model supports only literals, *, ** and ?");
  let re = "";
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i]!;
    if (c === "*" && pattern[i + 1] === "*") { re += ".*"; i++; }      // super wildcard: crosses separators
    else if (c === "*") re += "[^./]*";                                // stops at '.' and '/'
    else if (c === "?") re += "[^./]";
    else re += c.replace(/[.+^$()|]/g, "\\$&");
  }
  return new RegExp(`^${re}$`, "s");
}
const matches = (pattern: string, url: string) => globToRegExp(pattern).test(url.split("#")[0]!);

// Rows printed by the real Go run (pattern, url, match).
const GO_ORACLE: [string, string, boolean][] = [
  ["https://**--beachday.netlify.app/**", "https://deploy-preview-12--beachday.netlify.app/auth/callback", true],
  ["https://**--beachday.netlify.app/**", "https://evil.example/x--beachday.netlify.app/", true],
  ["https://**--beachday.netlify.app/**", "https://evil.example/?q=--beachday.netlify.app/", true],
  ["https://**--beachday.netlify.app/**", "https://attacker--beachday.netlify.app.evil.example/", false],
  ["https://**--beachday.netlify.app/**", "https://a.b--beachday.netlify.app/x", true],
  ["https://**--beachday.netlify.app/**", "https://beachday.netlify.app/auth/callback", false],
  ["https://*--beachday.netlify.app/**", "https://deploy-preview-12--beachday.netlify.app/auth/callback", true],
  ["https://*--beachday.netlify.app/**", "https://evil.example/x--beachday.netlify.app/", false],
  ["https://*--beachday.netlify.app/**", "https://a.b--beachday.netlify.app/x", false],
  ["https://beachday.netlify.app/auth/callback", "https://beachday.netlify.app/auth/callback", true],
  ["https://beachday.netlify.app/auth/callback", "https://beachday.netlify.app/auth/callback/../../x", false],
  ["https://beachday.netlify.app/auth/callback", "https://deploy-preview-12--beachday.netlify.app/auth/callback", false],
  ["https://deploy-preview-*--beachday.netlify.app/**", "https://deploy-preview-666--beachday.netlify.app/auth/callback", true],
  ["https://deploy-preview-*--beachday.netlify.app/**", "https://evil.example/deploy-preview-1--beachday.netlify.app/", false],
];

// ---- Part B: policy for the Beach Day allow-list ----------------------------------------------------
/** Returns a list of problems; empty means the list is acceptable. `site` is the exact production origin. */
export function checkRedirectAllowList(entries: string[], site: string): string[] {
  const allowed = new Set([`${site}/auth/callback`, `${site}/auth/reset`]);
  const errs: string[] = [];
  for (const e of entries) {
    if (allowed.has(e)) continue;
    if (/^http:\/\/localhost:\d{2,5}\/\*\*$/.test(e)) continue;          // local dev only; remove when unused
    if (e.includes("**")) errs.push(`${e}: '**' can cross '.' and '/' and match any host`);
    else if (/netlify\.app/.test(e)) errs.push(`${e}: deploy previews get no auth on the production project (S1)`);
    else if (/[*?]/.test(e)) errs.push(`${e}: wildcards are not allowed outside localhost`);
    else errs.push(`${e}: not an exact production auth URL`);
  }
  return errs;
}

const SITE = "https://beachday.example";

test("model agrees with every row of the real Go run", () => {
  for (const [p, u, want] of GO_ORACLE) assert.equal(matches(p, u), want, `${p}  ${u}`);
});

test("the Supabase docs' preview pattern '**--<site>.netlify.app/**' is an open redirect to any host", () => {
  const p = "https://**--beachday.netlify.app/**";
  assert.equal(matches(p, "https://evil.example/steal--beachday.netlify.app/"), true);
  assert.equal(matches(p, "https://evil.example/cb?x=--beachday.netlify.app/y"), true);
});

test("even the narrow 'deploy-preview-*' pattern trusts every PR preview build (attacker-authored code)", () => {
  const p = "https://deploy-preview-*--beachday.netlify.app/**";
  assert.equal(matches(p, "https://deploy-preview-666--beachday.netlify.app/auth/callback"), true);
  assert.equal(matches(p, "https://evil.example/deploy-preview-1--beachday.netlify.app/"), false);
});

test("policy: the Beach Day list passes; preview, wildcard and loose entries are refused", () => {
  assert.deepEqual(checkRedirectAllowList([`${SITE}/auth/callback`, `${SITE}/auth/reset`, "http://localhost:5173/**"], SITE), []);
  const bad = [
    "https://**--beachday.netlify.app/**", "https://*--beachday.netlify.app/**", "https://deploy-preview-*--beachday.netlify.app/**",
    `${SITE}/**`, `${SITE}/auth/*`, "https://beachday.netlify.app/auth/callback", "http://localhost:5173/auth/**/x/**x",
    "http://127.0.0.1:5173/**", `${SITE}/auth/callback?next=/console`,
  ];
  for (const e of bad) assert.equal(checkRedirectAllowList([e], SITE).length, 1, e);
});
