import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    timezoneId: "America/New_York", // stable "1 pm" regardless of CI machine
    locale: "en-US",
    trace: "off",
  },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 13"], browserName: "chromium" } }, // WebKit not installed here; real iOS runs on device checklist
    { name: "android", use: { ...devices["Pixel 7"] } },
  ],
  webServer: { command: "node serve.mjs", url: "http://127.0.0.1:4173", reuseExistingServer: !process.env.CI },
});
