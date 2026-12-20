import { test, expect } from "@playwright/test";

test.describe("Password reset flow", () => {
  test("login page links to forgot password", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("link", { name: /forgot password/i })).toBeVisible();
  });

  test("forgot-password page renders the request form", async ({ page }) => {
    await page.goto("/forgot-password");
    await expect(page.getByRole("heading", { name: /reset your password/i })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByRole("button", { name: /send reset link/i })).toBeVisible();
  });

  test("update-password without a reset session offers a new link", async ({ page }) => {
    await page.goto("/update-password");
    await expect(page.getByRole("heading", { name: /this link no longer works/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /request a new link/i })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  test("an expired e-mail link explains itself on the reset form", async ({ page }) => {
    await page.goto("/forgot-password?error=invalid_link");
    await expect(page.getByText(/expired or was already used/i)).toBeVisible();
  });
});
