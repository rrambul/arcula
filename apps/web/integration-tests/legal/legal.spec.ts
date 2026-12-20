import { test, expect } from "@playwright/test";

// Legal pages must be reachable without signing in.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Legal pages", () => {
  test("privacy policy is publicly accessible", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page).toHaveURL(/\/privacy/);
    await expect(page.getByRole("heading", { name: /privacy policy/i, level: 1 })).toBeVisible();
  });

  test("terms of service is publicly accessible", async ({ page }) => {
    await page.goto("/terms");
    await expect(page).toHaveURL(/\/terms/);
    await expect(page.getByRole("heading", { name: /terms of service/i, level: 1 })).toBeVisible();
  });
});
