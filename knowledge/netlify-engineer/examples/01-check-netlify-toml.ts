// Example 1: parse netlify.toml with a real TOML parser and check Beach Day's rules (D4 Free plan, D6 Supabase Auth).
// Run: node --experimental-strip-types 01-check-netlify-toml.ts [path]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "smol-toml";

export function checkConfig(src: string): string[] {
  const c = parse(src) as any;
  const p: string[] = [];
  if (c.build?.publish !== "dist") p.push("build.publish must be dist (Vite output)");
  if (c.functions?.directory !== "netlify/functions") p.push("functions.directory must be netlify/functions");
  if (/(sk-ant-|github_pat_|ghp_|ANTHROPIC_API_KEY\s*=|GITHUB_TOKEN\s*=)/.test(src)) p.push("secret-looking value in netlify.toml");
  const headers: { for: string; values: Record<string, string> }[] = c.headers ?? [];
  const all = headers.find((h) => h.for === "/*")?.values ?? {};
  const csp = all["Content-Security-Policy"] ?? "";
  const directives = Object.fromEntries(csp.split(";").map((d) => d.trim()).filter(Boolean).map((d) => { const [k, ...v] = d.split(/\s+/); return [k, v]; }));
  for (const d of ["default-src", "script-src", "connect-src", "frame-ancestors", "base-uri", "object-src"]) if (!directives[d]) p.push(`CSP missing ${d}`);
  if ((directives["script-src"] ?? []).some((v: string) => v.includes("unsafe"))) p.push("script-src must not allow unsafe-inline/unsafe-eval");
  if (!(directives["frame-ancestors"] ?? []).includes("'none'")) p.push("frame-ancestors must be 'none'");
  for (const host of ["https://api.open-meteo.com", "https://marine-api.open-meteo.com"]) if (!(directives["connect-src"] ?? []).includes(host)) p.push(`connect-src must allow ${host}`);
  if ((directives["connect-src"] ?? []).some((v: string) => /anthropic|github/.test(v))) p.push("the browser must never call Claude or GitHub directly");
  if (all["X-Content-Type-Options"] !== "nosniff") p.push("X-Content-Type-Options: nosniff missing");
  if (headers.find((h) => h.for === "/manifest.webmanifest")?.values["Content-Type"] !== "application/manifest+json") p.push("manifest content type");
  if (headers.find((h) => h.for === "/sw.js")?.values["Cache-Control"] !== "no-cache") p.push("sw.js must be no-cache so updates are seen");
  // --- D6: Supabase Auth ---
  // The browser talks to exactly one Supabase origin (the project), never a wildcard or http.
  const supa = (directives["connect-src"] ?? []).filter((v: string) => /supabase\./.test(v));
  if (supa.length !== 1) p.push("connect-src must list exactly one Supabase origin (https://<project-ref>.supabase.co)");
  for (const v of supa) if (!/^https:\/\/(<project-ref>|[a-z0-9]{20})\.supabase\.co$/.test(v)) p.push(`connect-src Supabase origin must be exact https://<project-ref>.supabase.co, not ${v}`);
  // A secret-level Supabase key must never appear, even in a comment (D6: publishable key only).
  if (/sb_secret_|service[_-]?role/i.test(src)) p.push("Supabase secret or service_role key (or its name) in netlify.toml");
  // The legacy anon JWT key is not used either (D6 names the publishable key), and no JWT-shaped value belongs here.
  if (/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/.test(src)) p.push("JWT-looking value in netlify.toml");
  // Superseded by D6: the console password gate must not come back.
  if (/CONSOLE_PASSWORD_HASH|SESSION_SECRET/.test(src)) p.push("CONSOLE_PASSWORD_HASH / SESSION_SECRET are superseded by D6");
  // No VITE_ variable may look like a secret (Vite inlines VITE_* into the bundle).
  const envTables: Record<string, unknown>[] = [c.build?.environment, ...Object.values(c.context ?? {}).map((x: any) => x?.environment)].filter(Boolean);
  for (const t of envTables) for (const k of Object.keys(t)) if (/^VITE_/.test(k) && /SECRET|TOKEN|PASSWORD|PRIVATE/i.test(k)) p.push(`${k}: a VITE_ variable must be public`);
  // Auth return pages: rewritten to the SPA shell (status 200) and served fresh.
  const redirects: { from: string; to: string; status?: number; force?: boolean }[] = c.redirects ?? [];
  for (const from of ["/auth/callback", "/auth/reset"]) {
    const r = redirects.find((x) => x.from === from);
    if (!r || r.to !== "/index.html" || r.status !== 200) p.push(`${from} needs a rewrite to /index.html with status 200`);
  }
  if (headers.find((h) => h.for === "/auth/*")?.values["Cache-Control"] !== "no-cache") p.push("/auth/* must be Cache-Control: no-cache");
  return p;
}

// ADR 0002: shared function code lives in netlify/functions/_lib/. Netlify treats a subdirectory's entry file named
// `index` or like the directory as a function, so nothing there may be named that (get-started page, 2026-12-13).
export function checkFunctionLayout(files: string[]): string[] {
  const p: string[] = [];
  for (const f of files) {
    const m = f.match(/^netlify\/functions\/(_lib|_shared)\/(.*)$/);
    if (!m) continue;
    if (m[1] === "_shared") p.push(`${f}: _shared/ is not used (ADR 0002), use _lib/`);
    const parts = (m[2] ?? "").split("/");
    const name = parts[parts.length - 1] ?? "";
    const dir = parts.length > 1 ? parts[parts.length - 2] : m[1];
    if (/^(index|_lib)\.[cm]?[jt]s$/.test(name)) p.push(`${f}: could be detected as a function entry file`);
    if (dir && name.replace(/\.[cm]?[jt]s$/, "") === dir) p.push(`${f}: named like its directory, could be detected as a function`);
  }
  return p;
}

const path = process.argv[2] ?? new URL("./01-netlify.toml", import.meta.url).pathname;
const src = readFileSync(path, "utf8");
assert.deepEqual(checkConfig(src), []);
const bad = checkConfig(src.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'").replace("frame-ancestors 'none'; ", "")
  .replace("connect-src 'self'", "connect-src 'self' https://api.anthropic.com"));
console.log("caught:", bad);
assert.ok(bad.length >= 3);

// D6 negative tests: every new rule must fire on its own, and the good config must stay clean.
const mutate = (from: string | RegExp, to: string) => { const out = src.replace(from, to); assert.notEqual(out, src, `mutation did not apply: ${from}`); return out; };
const expectCaught = (label: string, cfg: string, re: RegExp) => { const r = checkConfig(cfg); assert.ok(r.some((x) => re.test(x)), `${label} not caught: ${JSON.stringify(r)}`); console.log("caught:", label); };
expectCaught("missing Supabase origin", mutate(/ https:\/\/<project-ref>\.supabase\.co/, ""), /exactly one Supabase origin/);
expectCaught("wildcard Supabase origin", mutate("https://<project-ref>.supabase.co", "https://*.supabase.co"), /exact https/);
expectCaught("http Supabase origin", mutate("https://<project-ref>.supabase.co", "http://<project-ref>.supabase.co"), /exact https/);
expectCaught("sb_secret_ key", src + '\n[context.production.environment]\n  SUPABASE_KEY = "sb_secret_' + "x".repeat(20) + '"\n', /secret or service_role/);
expectCaught("service_role variable", src + '\n[context.production.environment]\n  SUPABASE_SERVICE_ROLE_KEY = "x"\n', /secret or service_role/);
expectCaught("service_role named in a comment", src + "\n# SUPABASE_SERVICE_ROLE_KEY goes here\n", /secret or service_role/);
expectCaught("legacy anon JWT", src + '\n[context.production.environment]\n  SUPABASE_PUBLISHABLE_KEY = "' + ["eyJhbGciOiJIUzI1NiJ9", "eyJyb2xlIjoiYW5vbiJ9", "c2lnbmF0dXJl"].join(".") + '"\n', /JWT-looking/);
expectCaught("superseded console password", src + '\n[context.production.environment]\n  CONSOLE_PASSWORD_HASH = "x"\n', /superseded by D6/);
expectCaught("secret-looking VITE_ variable", mutate('NODE_VERSION = "22"', 'NODE_VERSION = "22"\n  VITE_SUPABASE_SECRET_KEY = "x"'), /VITE_ variable must be public/);
expectCaught("no /auth/callback rewrite", mutate('from = "/auth/callback"', 'from = "/auth/other"'), /\/auth\/callback needs a rewrite/);
expectCaught("auth rewrite is a redirect, not a rewrite", mutate(/(from = "\/auth\/reset"\n  to = "\/index.html"\n  status = )200/, "$1301"), /\/auth\/reset needs a rewrite/);
expectCaught("/auth/* cached", mutate('for = "/auth/*"\n  [headers.values]\n    Cache-Control = "no-cache"', 'for = "/auth/*"\n  [headers.values]\n    Cache-Control = "public, max-age=31536000"'), /\/auth\/\* must be/);

// ADR 0002 layout check (docs/netlify-engineer/docs/functions-api-and-config.md).
assert.deepEqual(checkFunctionLayout(["netlify/functions/agents.mts", "netlify/functions/_lib/auth/guard.mts", "netlify/functions/_lib/security/origin.mts", "netlify/functions/_lib/github.mts"]), []);
for (const bad of ["netlify/functions/_lib/index.mts", "netlify/functions/_lib/_lib.mts", "netlify/functions/_lib/auth/index.mts", "netlify/functions/_lib/auth/auth.mts", "netlify/functions/_shared/auth.mts"])
  assert.ok(checkFunctionLayout([bad]).length >= 1, `layout check missed ${bad}`);
console.log("caught: function layout (index.*, _lib.*, auth.* in auth/, _shared/)");
// A real parser also catches structural mistakes Netlify would reject, e.g. a duplicated table.
assert.throws(() => checkConfig(src + "\n[build.environment]\n"), /redefine/);
console.log("01-check-netlify-toml: config valid; bad variants caught");
