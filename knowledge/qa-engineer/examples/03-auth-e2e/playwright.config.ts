import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4174", timezoneId: "America/New_York", locale: "en-US", trace: "off" },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 13"], browserName: "chromium" } }, // WebKit is not installed here; the iOS standalone PWA return is a device-checklist item
    { name: "android", use: { ...devices["Pixel 7"] } },
  ],
  webServer: { command: "node serve.mjs", url: "http://127.0.0.1:4174", reuseExistingServer: !process.env.CI },
});
