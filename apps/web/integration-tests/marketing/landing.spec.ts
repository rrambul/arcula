import { test, expect } from "@playwright/test";

// The landing page is for logged-out visitors, so clear the authenticated
// storage state this project applies by default.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Landing page", () => {
  test("shows the marketing landing to logged-out visitors at the root", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("in focus.")).toBeVisible();
    await expect(page.locator('a[href="/signup"]').first()).toBeVisible();
  });

  test("hero call to action leads to sign up", async ({ page }) => {
    await page.goto("/");
    await page.locator('a[href="/signup"]').first().click();
    await expect(page).toHaveURL(/\/signup/);
  });
});
