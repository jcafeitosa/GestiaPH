import { defineConfig, devices } from "@playwright/test";

// E2E against the real API and the seeded dev database (no page.route mocks). The servers are started by
// scripts/e2e-real.sh, which seeds the database first; this config only drives the browser.
// Origin is localhost, because BETTER_AUTH_URL / WEB_ORIGIN are http://localhost:5173 (the API rejects others).
const BASE_URL = process.env.E2E_REAL_BASE_URL ?? "http://localhost:5173";
const CHROMIUM_PATH = process.env.PLAYWRIGHT_CHROMIUM_PATH;

export default defineConfig({
  testDir: "./e2e/real",
  testMatch: "**/*.real.e2e.ts",
  // Auth rate limits (rate_limit table) are shared across tests, so run serially against the one database.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results-real",
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium-real",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {},
      },
    },
  ],
});
