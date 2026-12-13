// Example 1: Beach Day e2e with mocked Open-Meteo (real recorded fixtures), axe, error and storm paths.
// Run (from knowledge/qa-engineer/examples/01-e2e): npx playwright test --trace off
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const fx = (name: string) => JSON.parse(readFileSync(new URL(`../../../../open-meteo-integration/examples/fixtures/${name}`, import.meta.url), "utf8"));
const forecast = fx("south-beach-forecast.json"), marine = fx("south-beach-marine.json");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function mockOpenMeteo(page: Page, f: unknown = forecast, m: unknown = marine, status = 200) {
  await page.route("https://api.open-meteo.com/v1/forecast**", (route) => route.fulfill({ status, json: f }));
  await page.route("https://marine-api.open-meteo.com/v1/marine**", (route) => route.fulfill({ status: 200, json: m }));
}

test("shows a verdict with reasons from the recorded South Beach forecast, and passes axe", async ({ page }) => {
  await mockOpenMeteo(page);
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Good");
  await expect(page.getByRole("listitem")).toHaveText([/Wind 19 mph, gusts to 26 mph/, /Surf roughness: waves about 4 ft/]);
  await expect(page.getByRole("link", { name: "NWS Surf Zone Forecast" })).toHaveAttribute("href", "https://www.weather.gov/mfl/");
  const axe = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(axe.violations).toEqual([]);
});

test("heavy thunderstorm code 97 gives 'No — thunderstorms'", async ({ page }) => {
  const stormy = structuredClone(forecast);
  for (const h of [12, 13, 14]) stormy.hourly.weather_code[h] = 97; // US models report 95/97, not 96/99
  await mockOpenMeteo(page, stormy);
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("No — thunderstorms");
});

test("null marine data says 'unavailable', never 0 ft", async ({ page }) => {
  const noWaves = structuredClone(marine);
  noWaves.hourly.wave_height = noWaves.hourly.wave_height.map(() => null);
  await mockOpenMeteo(page, forecast, noWaves);
  await page.goto("/");
  await expect(page.getByText("Surf data unavailable")).toBeVisible();
  await expect(page.getByText(/0 ft/)).toHaveCount(0);
});

test("Open-Meteo 400 error shows a clear message and a working Try Again", async ({ page }) => {
  await mockOpenMeteo(page, { error: true, reason: "Cannot initialize WeatherVariable" }, marine, 400);
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText(/Can't load the forecast/);
  const axe = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(axe.violations).toEqual([]);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await mockOpenMeteo(page);
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(page.getByRole("status")).toHaveText("Good");
});
