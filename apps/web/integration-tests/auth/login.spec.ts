import { test, expect, Page, BrowserContext } from "@playwright/test";
import { Login } from "../fixtures";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("User Authentication", () => {
  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block" });
    page = await context.newPage();
  });

  test.describe("when user visits login page", () => {
    test.beforeAll(async () => {
      await page.goto("/login");
    });

    test("displays login form", async () => {
      await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    });

    test("displays link to signup page", async () => {
      await expect(page.getByRole("link", { name: /create account/i })).toBeVisible();
    });
  });

  test.describe("when user enters invalid credentials", () => {
    test.beforeAll(async () => {
      await page.getByLabel("Email").fill("invalid@example.com");
      await page.getByLabel("Password", { exact: true }).fill("wrongpassword");
      await page.getByRole("button", { name: /sign in/i }).click();
    });

    test("displays error message", async () => {
      await expect(page.getByText(/incorrect email or password/i)).toBeVisible();
    });

    test("remains on login page", async () => {
      await expect(page).toHaveURL(/\/login/);
    });
  });

  test.describe("when user enters valid credentials", () => {
    test.beforeAll(async () => {
      const login = new Login(page);
      await page.goto("/login");
      await login.withCredentials(
        process.env.TEST_USER_EMAIL || "test@example.com",
        process.env.TEST_USER_PASSWORD || "testpassword123",
      );
    });

    test("navigates to dashboard", async () => {
      await expect(page).toHaveURL(/\/$|\/dashboard/);
    });

    test("displays dashboard heading", async () => {
      await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible();
    });

    test("displays navigation sidebar", async () => {
      await expect(page.getByRole("navigation")).toBeVisible();
    });
  });

  test.describe("when authenticated user tries to access login page", () => {
    test.beforeAll(async () => {
      await page.goto("/login");
    });

    test("redirects to dashboard", async () => {
      await expect(page).toHaveURL(/\/$|\/dashboard/);
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
