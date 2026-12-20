import { test, expect, Page, BrowserContext } from "@playwright/test";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Protected Routes", () => {
  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block" });
    page = await context.newPage();
  });

  const protectedRoutes = [
    "/dashboard",
    "/transactions",
    "/categories",
    "/credit-cards",
    "/installments",
    "/investments",
  ];

  protectedRoutes.forEach((route) => {
    test.describe(`when unauthenticated user tries to access ${route}`, () => {
      test.beforeAll(async () => {
        await page.goto(route);
      });

      test("redirects to login page", async () => {
        await expect(page).toHaveURL(/\/login/);
      });
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
