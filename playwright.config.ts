import { defineConfig, devices } from "@playwright/test";

// E2E suite for apps/web. Runs against the Vite dev server on a fixed port; the API is never
// started: every network call the specs need is mocked with page.route (see e2e/support).
const PORT = Number(process.env.E2E_PORT ?? 5174);
const BASE_URL = `http://127.0.0.1:${PORT}`;

// Optional: point at a system Chromium. When unset, Playwright uses its own browser (PLAYWRIGHT_BROWSERS_PATH).
const CHROMIUM_PATH = process.env.PLAYWRIGHT_CHROMIUM_PATH;

export default defineConfig({
  testDir: "./e2e",
  // `.e2e.ts` keeps these files out of `bun test`, which also collects `*.spec.ts`.
  testMatch: "**/*.e2e.ts",
  // e2e/real runs against the real API with playwright.real.config.ts, not with the mocks.
  testIgnore: ["**/real/**", "**/marketing/**"],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
  ],
  outputDir: "test-results",
  use: {
    baseURL: BASE_URL,
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {},
      },
    },
  ],
  webServer: {
    command: `bun run --cwd apps/web dev -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `${BASE_URL}/entrar`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
