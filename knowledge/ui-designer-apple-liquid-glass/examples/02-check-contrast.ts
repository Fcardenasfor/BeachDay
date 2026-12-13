// Example 2: prove every text/surface pair in 01-design-tokens.json meets the contrast rules,
// including translucent glass composited over the worst-case backdrop.
// Run: node --experimental-strip-types 02-check-contrast.ts
// History: the first run failed one pair (dark accent on dark glass over a white photo: 4.44:1),
// so the dark glass alpha went from 0.80 to 0.86. This is exactly what the check is for.
// Rules (HIG Accessibility + Dark Mode, matching WCAG 2.2 AA): text ≤ 17 pt needs 4.5:1;
// 18 pt+ or bold needs 3:1; Dark Mode asks to strive for 7:1 on custom colours in small text.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type RGB = [number, number, number];
const tokens = JSON.parse(readFileSync(new URL("./01-design-tokens.json", import.meta.url), "utf8"));

function parse(c: string): { rgb: RGB; a: number } {
  if (c.startsWith("#")) return { rgb: [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as RGB, a: 1 };
  const m = /rgba\((\d+),(\d+),(\d+),([\d.]+)\)/.exec(c.replace(/\s/g, ""));
  if (!m) throw new Error(`bad colour ${c}`);
  return { rgb: [Number(m[1]), Number(m[2]), Number(m[3])], a: Number(m[4]) };
}
/** Source-over compositing of a translucent colour onto an opaque backdrop. */
const over = (fg: { rgb: RGB; a: number }, bg: RGB): RGB => fg.rgb.map((v, i) => Math.round(v * fg.a + bg[i]! * (1 - fg.a))) as RGB;
/** WCAG 2.x relative luminance and contrast ratio. */
const lum = ([r, g, b]: RGB) => {
  const f = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const contrast = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

// Sanity checks against known WCAG values.
assert.equal(contrast([0, 0, 0], [255, 255, 255]).toFixed(1), "21.0");
assert.equal(contrast([118, 118, 118], [255, 255, 255]).toFixed(2), "4.54"); // #767676 is the classic 4.5:1 grey

const rows: string[] = [];
let failures = 0;
function check(mode: string, pal: Record<string, string>, surfaceName: string, surface: RGB, textName: string, min: number) {
  const text = parse(pal[textName]!).rgb;
  const r = contrast(text, surface);
  const ok = r >= min;
  if (!ok) failures++;
  rows.push(`${ok ? "PASS" : "FAIL"} ${mode.padEnd(22)} ${textName.padEnd(16)} on ${surfaceName.padEnd(26)} ${r.toFixed(2)}:1 (min ${min})`);
  return r;
}

for (const mode of ["light", "dark", "lightIncreasedContrast", "darkIncreasedContrast"]) {
  const baseMode = mode.replace("IncreasedContrast", "");
  const pal = { ...tokens.color[baseMode], ...(tokens.color[mode] ?? {}) };
  const solids: [string, RGB][] = [["surface.base", parse(pal["surface.base"]).rgb], ["surface.elevated", parse(pal["surface.elevated"]).rgb]];
  const glass = parse(pal["surface.glass"]);
  const glassOver: [string, RGB][] = tokens.worstCaseBackdrops[baseMode].map((b: string) => [`glass over ${b}`, over(glass, parse(b).rgb)]);
  for (const [sn, s] of [...solids, ...glassOver]) {
    check(mode, pal, sn, s, "label.primary", 7);      // primary text: strive for 7:1 (HIG Dark Mode); we require it
    check(mode, pal, sn, s, "label.secondary", 4.5);  // small text minimum
    check(mode, pal, sn, s, "accent", 4.5);           // links and button labels
    for (const v of ["verdict.great", "verdict.good", "verdict.fair", "verdict.poor", "verdict.no"]) check(mode, pal, sn, s, v, 3); // verdict word is 28 px bold
  }
}
console.log(rows.filter((r) => r.startsWith("FAIL")).join("\n") || "(no failures)");
console.log(rows.filter((r) => /label\.secondary/.test(r) && /glass over #0A6FA3|glass over #000000/.test(r)).join("\n"));
assert.equal(failures, 0, `${failures} contrast failures`);
console.log(`02-check-contrast: ${rows.length} pairs checked, all pass`);
