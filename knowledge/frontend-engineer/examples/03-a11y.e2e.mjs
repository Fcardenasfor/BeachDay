// Runs both example pages in real Chromium with axe-core (WCAG 2.2 AA tags) and behaviour checks.
// Run: node 03-a11y.e2e.mjs
import { chromium, devices } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";

const url = (f) => new URL(f, import.meta.url).href;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();

  // 1. Verdict card + dialog
  await page.goto(url("01-verdict-card.html"));
  let axe = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  assert.deepEqual(axe.violations.map((v) => v.id), [], JSON.stringify(axe.violations, null, 2));
  assert.equal(await page.getByRole("status").first().innerText(), "Good"); // the verdict is text, not just colour
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  assert.doesNotMatch(viewport, /user-scalable=no|maximum-scale=1(\D|$)/, "never block zoom");
  for (const b of await page.getByRole("button").all()) {
    const box = await b.boundingBox(); if (!box) continue;
    assert.ok(box.height >= 44 && box.width >= 44, "touch target ≥ 44×44");
  }
  await page.getByRole("button", { name: "Approve changes…" }).click();
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Cancel", "autofocus lands on Cancel");
  axe = await new AxeBuilder({ page }).withTags(TAGS).analyze(); // scan with the modal open
  assert.deepEqual(axe.violations.map((v) => v.id), []);
  await page.keyboard.press("Escape");
  await page.getByText("Cancelled. Nothing was committed.").waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.id), "open-confirm", "focus returns to the opener");

  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.locator(".glass").first().evaluate((el) => getComputedStyle(el).transitionDuration), "0s");

  // 2. Streamed chat log
  await page.goto(url("02-streamed-chat.html"));
  await page.evaluate(() => { for (const d of ["South Beach looks ", "good today. Wind is ", "about 20 mph! Bring ", "a hat"]) window.onDelta(d); });
  assert.deepEqual(await page.locator("#log p").allInnerTexts(), ["South Beach looks good today.", "Wind is about 20 mph!"]);
  assert.equal(await page.locator("#draft").getAttribute("aria-hidden"), "true");
  await page.evaluate(() => window.onDone());
  assert.deepEqual(await page.locator("#log p").allInnerTexts(), ["South Beach looks good today.", "Wind is about 20 mph!", "Bring a hat"]);
  axe = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  assert.deepEqual(axe.violations.map((v) => v.id), []);
  console.log("03-a11y.e2e: axe found 0 WCAG 2.2 AA violations on 3 states; behaviour checks passed");
} finally { await browser.close(); }
