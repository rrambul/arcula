import { test, expect } from "@playwright/test";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe("PWA", () => {
  test("serves a branded offline fallback page", async ({ browser }) => {
    const context = await browser.newContext({
      serviceWorkers: "block",
      storageState: AUTH_STATE_PATH,
    });
    const page = await context.newPage();
    await page.goto("/offline");
    await expect(page.getByRole("heading", { name: /you're offline/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /try again/i })).toBeVisible();
    await context.close();
  });

  test("exposes an installable manifest", async ({ browser }) => {
    const context = await browser.newContext({
      serviceWorkers: "block",
      storageState: AUTH_STATE_PATH,
    });
    const page = await context.newPage();
    const res = await page.request.get("/manifest.webmanifest");
    expect(res.ok()).toBeTruthy();
    const manifest = await res.json();
    expect(manifest.name).toBe("Arcula");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBe(true);
    await context.close();
  });
});
