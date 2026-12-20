import { defineConfig, devices } from "@playwright/test";
import { AUTH_STATE_PATH } from "./integration-tests/global-setup";

/** E2E_PORT moves the app off 3000 when another dev server holds it. */
const PORT = Number(process.env.E2E_PORT || 3000);
const BASE_URL = process.env.E2E_BASE_URL || `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./integration-tests",
  globalSetup: "./integration-tests/global-setup.ts",
  globalTeardown: "./integration-tests/global-teardown.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  // 30s per test: the dev-mode webServer compiles routes on first hit, so the
  // first load of each route under parallel load can exceed a tighter budget.
  timeout: 30000,
  expect: { timeout: 5000 },
  use: {
    baseURL: BASE_URL,
    actionTimeout: 10000,
    navigationTimeout: 10000,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  projects: [
    // Tests that don't need auth (login/signup/protected-routes)
    {
      name: "no-auth",
      testMatch: /auth\/.*/,
      use: { ...devices["Desktop Chrome"] },
    },

    // Authenticated tests — use saved storage state
    {
      name: "authenticated",
      testIgnore: [/auth\/.*/, /smoke\/.*/],
      use: {
        ...devices["Desktop Chrome"],
        storageState: AUTH_STATE_PATH,
      },
    },
    // The smoke set CI runs: a desktop and a phone, signed in through the mock API.
    {
      name: "smoke-desktop",
      testMatch: /smoke\/.*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_STATE_PATH, locale: "en-US" },
    },
    {
      name: "smoke-phone",
      testMatch: /smoke\/.*\.spec\.ts/,
      // 375 px wide: the narrowest common phone (iPhone SE, mini).
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 375, height: 740 },
        storageState: AUTH_STATE_PATH,
        locale: "en-US",
      },
    },
  ],

  webServer: {
    command: `pnpm exec next dev --turbopack -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
