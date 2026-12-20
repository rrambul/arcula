import { chromium, type FullConfig } from "@playwright/test";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { startMockSupabaseServer } from "./mock-supabase-server";
import type http from "http";

const TEST_USER_EMAIL = process.env.TEST_USER_EMAIL || "test@example.com";
const TEST_USER_PASSWORD = process.env.TEST_USER_PASSWORD || "testpassword123";

export const AUTH_STATE_PATH = join(process.cwd(), "integration-tests/.auth/user.json");

let mockServer: http.Server | null = null;
export function getMockServer() {
  return mockServer;
}

function loadEnvFile(filePath: string): Record<string, string> {
  const env: Record<string, string> = {};
  try {
    const content = readFileSync(filePath, "utf-8");
    content.split("\n").forEach((line) => {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match) {
        const [, key, value] = match;
        if (key && value) {
          env[key.trim()] = value.trim();
        }
      }
    });
  } catch {
    // No env file: fall back to the defaults.
  }
  return env;
}

function writeEmptyAuthState() {
  mkdirSync(dirname(AUTH_STATE_PATH), { recursive: true });
  writeFileSync(AUTH_STATE_PATH, JSON.stringify({ cookies: [], origins: [] }));
}

async function isSupabaseReachable(url: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    await fetch(`${url}/auth/v1/settings`, { signal: controller.signal });
    clearTimeout(timeout);
    return true;
  } catch {
    return false;
  }
}

async function globalSetup(config: FullConfig) {
  const webEnv = loadEnvFile(join(process.cwd(), ".env.local"));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || webEnv.NEXT_PUBLIC_SUPABASE_URL || "";

  if (!supabaseUrl) {
    console.warn("⚠️  NEXT_PUBLIC_SUPABASE_URL not set — auth tests will be skipped");
    writeEmptyAuthState();
    return;
  }

  const reachable = await isSupabaseReachable(supabaseUrl);

  if (!reachable) {
    // Start mock Supabase server on the same port the app expects
    const url = new URL(supabaseUrl);
    const port = parseInt(url.port, 10) || 54321;
    try {
      mockServer = await startMockSupabaseServer(port);
    } catch (err) {
      console.warn(
        `⚠️  Could not start mock Supabase on port ${port} — auth tests will be skipped:`,
        err instanceof Error ? err.message : err,
      );
      writeEmptyAuthState();
      return;
    }
  } else {
    console.log(`✓ Using real Supabase at ${supabaseUrl}`);
  }

  // Sign in via browser to capture auth cookies
  const baseURL = config.projects[0]?.use.baseURL || "http://localhost:3000";
  const browser = await chromium.launch();
  // Match the test projects' default locale — raw contexts inherit the system
  // locale, and a pt-BR sign-in page breaks the English label selectors below.
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();

  try {
    await page.goto(`${baseURL}/login`);
    await page.getByLabel("Email").fill(TEST_USER_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(TEST_USER_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    // 30s: the dev-mode webServer compiles the dashboard route on first hit,
    // which can exceed a tighter budget under parallel load.
    await page.waitForURL(/\/(dashboard)?$/, { timeout: 30000 });

    // Pre-accept the cookie notice so its fixed bottom banner doesn't overlay
    // page content (e.g. the Delete Account button) during tests.
    await page.evaluate(() => localStorage.setItem("arcula-cookie-consent", "1"));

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
