import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Global Search (command palette)", () => {
  let apiMock: ApiMock;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    await apiMock.mockCategories([
      {
        id: "cat-1",
        name: "Groceries",
        type: "EXPENSE",
        icon: null,
        color: null,
        userId: "u",
        budgetGroupId: null,
      },
    ]);
    await apiMock.mockFunds([
      {
        id: "f-1",
        name: "Emergency Fund",
        amount: 1000,
        parentId: null,
        userId: "u",
        date: "2026-01-01",
      },
    ]);
    await apiMock.mockInvestments([]);
    await apiMock.mockCreditCards([]);
    await apiMock.mockWishlist([]);
    await page.goto("/categories");
    await page
      .getByRole("heading", { name: /categories/i })
      .first()
      .waitFor({ state: "visible" });
  });

  test("opens via the sidebar search button", async () => {
    await page
      .getByRole("button", { name: /^search$/i })
      .first()
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("finds a category by name", async () => {
    await page
      .getByRole("dialog")
      .getByPlaceholder(/search/i)
      .fill("Groc");
    await expect(page.getByRole("dialog").getByRole("button", { name: "Groceries" })).toBeVisible();
  });

  test("finds a fund by name", async () => {
    await page
      .getByRole("dialog")
      .getByPlaceholder(/search/i)
      .fill("Emergency");
    await expect(
      page.getByRole("dialog").getByRole("button", { name: "Emergency Fund" }),
    ).toBeVisible();
  });

  test("navigates to the target page when a result is clicked", async () => {
    await page
      .getByRole("dialog")
      .getByPlaceholder(/search/i)
      .fill("Emergency");
    await page.getByRole("dialog").getByRole("button", { name: "Emergency Fund" }).click();
    await expect(page).toHaveURL(/\/funds/);
  });

  test.afterAll(async () => {
    await context.close();
  });
});
