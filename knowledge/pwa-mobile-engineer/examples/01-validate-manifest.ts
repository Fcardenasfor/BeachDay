// Example 1: check a manifest against MDN's Chromium install requirements and Beach Day's own rules.
// Run: node --experimental-strip-types 01-validate-manifest.ts [path]   (defaults to 01-manifest.webmanifest)
// What good looks like: required members (MDN), 192 and 512 icons, a separate maskable icon,
// an explicit id (MDN recommends it; iOS 16.4 uses it), standalone display (the only mode iOS supports),
// description and screenshots (the richer Android install dialog), start_url inside scope.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

interface Icon { src: string; sizes: string; type?: string; purpose?: string }
export function validateManifest(m: Record<string, any>): string[] {
  const errors: string[] = [];
  if (!m.name && !m.short_name) errors.push("name or short_name is required");
  if (m.short_name && m.short_name.length > 12) errors.push("short_name should fit under a home-screen icon (≤ 12 chars)");
  const icons: Icon[] = Array.isArray(m.icons) ? m.icons : [];
  const has = (size: string, purpose = "any") =>
    icons.some((i) => i.sizes.split(" ").includes(size) && (i.purpose ?? "any").split(" ").includes(purpose));
  if (!has("192x192")) errors.push("icons must contain a 192px icon");
  if (!has("512x512")) errors.push("icons must contain a 512px icon");
  if (!icons.some((i) => (i.purpose ?? "").includes("maskable"))) errors.push("add a maskable icon (Android adaptive icons)");
  if (icons.some((i) => (i.purpose ?? "").split(" ").includes("any") && (i.purpose ?? "").includes("maskable")))
    errors.push("don't combine 'any maskable' in one icon; padded icons look small where masks aren't applied");
  if (!m.start_url) errors.push("start_url is required");
  if (!m.display && !m.display_override) errors.push("display and/or display_override is required");
  if (m.display && m.display !== "standalone") errors.push("use display: standalone (only standalone is supported on iOS)");
  if (m.prefer_related_applications === true) errors.push("prefer_related_applications must be false or absent");
  if (!m.id) errors.push("include an id (MDN recommends it; iOS uses it with the name to identify installs)");
  if (!m.description || !Array.isArray(m.screenshots) || m.screenshots.length === 0)
    errors.push("description and screenshots enable the richer Android install dialog");
  if (m.scope && m.start_url) {
    const base = "https://beachday.example";
    if (!new URL(m.start_url, base).pathname.startsWith(new URL(m.scope, base).pathname)) errors.push("start_url must be inside scope");
  }
  return errors;
}

const path = process.argv[2] ?? new URL("./01-manifest.webmanifest", import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(path, "utf8"));
const errors = validateManifest(manifest);
assert.deepEqual(errors, [], errors.join("\n"));

// The validator catches the common mistakes.
assert.ok(validateManifest({ ...manifest, icons: manifest.icons.slice(1) }).includes("icons must contain a 192px icon"));
assert.ok(validateManifest({ ...manifest, display: "minimal-ui" }).some((e) => e.includes("standalone")));
assert.ok(validateManifest({ ...manifest, id: undefined }).some((e) => e.startsWith("include an id")));
assert.ok(validateManifest({ ...manifest, start_url: "/other/", scope: "/app/" }).includes("start_url must be inside scope"));
console.log("01-validate-manifest: manifest is valid; negative cases caught");
