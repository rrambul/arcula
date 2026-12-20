import { test, expect, Page, BrowserContext } from "@playwright/test";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("User Signup", () => {
  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block" });
    page = await context.newPage();
  });

  test.describe("when user visits signup page", () => {
    test.beforeAll(async () => {
      await page.goto("/signup");
    });

    test("displays signup form", async () => {
      await expect(page.getByRole("heading", { name: /create account/i })).toBeVisible();
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(page.getByLabel(/^Password$/)).toBeVisible();
    });

    test("displays link to login page", async () => {
      await expect(page.getByRole("link", { name: /sign in/i })).toBeVisible();
    });
  });

  test.describe("when user enters mismatched passwords", () => {
    test.beforeAll(async () => {
      await page.goto("/signup");
      await page.getByLabel("Email").fill("newuser@example.com");
      await page.getByLabel("Password", { exact: true }).fill("password123");
      await page.getByLabel(/confirm/i).fill("differentpassword");
      await page.getByRole("button", { name: /create/i }).click();
    });

    test("displays validation error", async () => {
      await expect(page.getByText(/passwords do not match/i)).toBeVisible();
    });
  });

  test.describe("when user enters weak password", () => {
    test.beforeAll(async () => {
      await page.goto("/signup");
      await page.getByLabel("Email").fill("newuser@example.com");
      await page.getByLabel("Password", { exact: true }).evaluate((el: HTMLInputElement) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        setter.call(el, "short");
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await page.getByLabel(/confirm/i).evaluate((el: HTMLInputElement) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        setter.call(el, "short");
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await page.evaluate(() => document.querySelector("form")?.requestSubmit());
    });

    test("displays password strength error", async () => {
      await expect(page.getByText(/password must be at least 8 characters/i)).toBeVisible();
    });
  });

  test.describe("when user fills in a new account", () => {
    test.beforeAll(async () => {
      await page.goto("/signup");
      await page.getByLabel("Your name").fill("Bia");
      await page.getByLabel("Email").fill("newuser@example.com");
      await page.getByLabel("Password", { exact: true }).fill("password123");
      await page.getByLabel(/confirm/i).fill("password123");
      await page.getByRole("button", { name: /create/i }).click();
    });

    test("signs in and opens the app", async () => {
      await expect(page).not.toHaveURL(/\/signup/);
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
