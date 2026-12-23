import { defineConfig, devices } from "@playwright/test";

// ADMIN_E2E_PORT lets the suite start its own admin server when another app
// already owns :3000 (reuseExistingServer would otherwise test that app).
const port = process.env.ADMIN_E2E_PORT ?? "3000";
const baseURL = process.env.ADMIN_E2E_BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  webServer: process.env.ADMIN_E2E_BASE_URL
    ? undefined
    : {
        // A production build by default: no dev overlay, same code paths users get.
        // ADMIN_E2E_DEV=1 uses the dev server for faster local iteration.
        command: process.env.ADMIN_E2E_DEV
          ? `pnpm exec next dev --port ${port}`
          : `pnpm exec next build && pnpm exec next start --port ${port}`,
        // A made-up address: e2e/error-reports.spec.ts catches what would be sent.
        env: { NEXT_PUBLIC_SENTRY_DSN: "https://e2e@sentry.invalid/1" },
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 300_000,
      },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "admin-desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } },
    },
  ],
});
