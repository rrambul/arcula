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

  test("update-password without a token offers a new link", async ({ page }) => {
    await page.goto("/update-password");
    await expect(page.getByRole("heading", { name: /this link no longer works/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /request a new link/i })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  test("a reset link sets the new password and offers to sign in", async ({ page }) => {
    await page.goto("/update-password?token=valid-token");
    await page.getByLabel("New password").fill("a brand new password");
    await page.getByLabel(/confirm/i).fill("a brand new password");
    await page.getByRole("button", { name: /update password/i }).click();
    await expect(page.getByRole("heading", { name: /password updated/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/login");
  });

  test("a used or expired reset link offers a new one", async ({ page }) => {
    await page.goto("/update-password?token=used-token");
    await page.getByLabel("New password").fill("a brand new password");
    await page.getByLabel(/confirm/i).fill("a brand new password");
    await page.getByRole("button", { name: /update password/i }).click();
    await expect(page.getByRole("heading", { name: /this link no longer works/i })).toBeVisible();
  });
});
