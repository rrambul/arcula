import { chromium, type FullConfig } from "@playwright/test";
import { writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import type http from "http";
import { TEST_USER, startMockApiServer } from "./mock-api-server";

export const AUTH_STATE_PATH = join(process.cwd(), "integration-tests/.auth/user.json");

let mockServer: http.Server | null = null;
export function getMockServer() {
  return mockServer;
}

function writeEmptyAuthState() {
  mkdirSync(dirname(AUTH_STATE_PATH), { recursive: true });
  writeFileSync(AUTH_STATE_PATH, JSON.stringify({ cookies: [], origins: [] }));
}

async function globalSetup(config: FullConfig) {
  // The Next server rewrites /api/* here (API_INTERNAL_URL, default localhost:3001).
  const port =
    Number(new URL(process.env.API_INTERNAL_URL || "http://localhost:3001").port) || 3001;
  try {
    mockServer = await startMockApiServer(port);
  } catch (err) {
    console.warn(
      `⚠️  Could not start the mock API on port ${port} (is a real API running?) — auth tests will be skipped:`,
      err instanceof Error ? err.message : err,
    );
    writeEmptyAuthState();
    return;
  }

  // Sign in via browser to capture the refresh cookie.
  const baseURL = config.projects[0]?.use.baseURL || "http://localhost:3000";
  const browser = await chromium.launch();
  // Match the test projects' default locale — raw contexts inherit the system
  // locale, and a pt-BR sign-in page breaks the English label selectors below.
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();

  try {
    await page.goto(`${baseURL}/login`);
    await page.getByLabel("Email").fill(TEST_USER.email);
    await page.getByLabel("Password", { exact: true }).fill(TEST_USER.password);
    await page.getByRole("button", { name: /sign in/i }).click();
    // 30s: the dev-mode webServer compiles the dashboard route on first hit,
    // which can exceed a tighter budget under parallel load.
    await page.waitForURL(/\/(dashboard)?$/, { timeout: 30000 });

    await context.storageState({ path: AUTH_STATE_PATH });
    console.log("✓ Auth state saved — all E2E tests ready");
  } catch (err) {
    console.warn(
      "⚠️  Auth login failed — auth tests will be skipped:",
      err instanceof Error ? err.message : err,
    );
    writeEmptyAuthState();
  } finally {
    await browser.close();
  }
}

export default globalSetup;
