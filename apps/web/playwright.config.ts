import { defineConfig, devices } from "@playwright/test";
import { AUTH_STATE_PATH } from "./integration-tests/global-setup";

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
    baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000",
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
      testIgnore: /auth\/.*/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: AUTH_STATE_PATH,
      },
    },
  ],

  webServer: {
    command: "pnpm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
