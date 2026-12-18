import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.MARKETING_E2E_PORT ?? 4175);
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./e2e/marketing",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-marketing-report" }],
  ],
  outputDir: "test-results/marketing",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: BASE_URL,
    trace: "off",
  },
  webServer: {
    command: `bun run --cwd apps/marketing preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: BASE_URL,
    env: {
      // Keep Astro's agent-aware preview in the foreground for Playwright lifecycle management.
      ASTRO_PREVIEW_BACKGROUND: "0",
      PUBLIC_SITE_URL: BASE_URL,
      PUBLIC_APP_URL: "http://127.0.0.1:8080",
      PUBLIC_API_URL: "http://127.0.0.1:8081",
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
