// Example 1: parse netlify.toml with a real TOML parser and check Beach Day's rules.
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
  return p;
}

const path = process.argv[2] ?? new URL("./01-netlify.toml", import.meta.url).pathname;
const src = readFileSync(path, "utf8");
assert.deepEqual(checkConfig(src), []);
const bad = checkConfig(src.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'").replace("frame-ancestors 'none'; ", "")
  .replace("connect-src 'self'", "connect-src 'self' https://api.anthropic.com"));
console.log("caught:", bad);
assert.ok(bad.length >= 3);
// A real parser also catches structural mistakes Netlify would reject, e.g. a duplicated table.
assert.throws(() => checkConfig(src + "\n[build.environment]\n"), /redefine/);
console.log("01-check-netlify-toml: config valid; bad variants caught");
