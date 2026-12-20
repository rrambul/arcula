import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Transactions - AI category suggestion", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);
    await apiMock.mockCategories([
      {
        id: "c1",
        name: "Transport",
        type: "EXPENSE",
        icon: null,
        color: null,
        userId: "u",
        budgetGroupId: null,
      },
      {
        id: "c2",
        name: "Food",
        type: "EXPENSE",
        icon: null,
        color: null,
        userId: "u",
        budgetGroupId: null,
      },
    ]);
    await apiMock.mockTransactions([]);
    await apiMock.mockCreditCards([]);
    await apiMock.mockFunds([]);
    await apiMock.mockMonthlySummary({
      month: "2026-06",
      totalIncome: 0,
      totalExpenses: 0,
      totalInvestments: 0,
      balance: 0,
      plannedVsRealized: {
        plannedExpenses: 0,
        realizedExpenses: 0,
        plannedIncome: 0,
        realizedIncome: 0,
        overdueExpenses: 0,
        overdueIncome: 0,
      },
      expensesByCategory: [],
      receivablesByCategory: [],
      budgetGroupSummary: [],
    });
    await apiMock.mock("**/api/categorize**", {
      categoryId: "c1",
      categoryName: "Transport",
      confidence: 0.9,
    });

    await page.goto("/transactions");
    await page
      .getByRole("heading", { name: /transactions/i })
      .first()
      .waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Add transaction", exact: true }).first().click();
    await dialog.waitForOpen();
  });

  test("suggests a category after typing a title", async () => {
    await page.getByLabel("Title").fill("Uber to the airport");
    await page.getByLabel("Title").blur();
    await expect(page.getByRole("button", { name: /suggested:\s*transport/i })).toBeVisible();
  });

  test("applies the suggestion to the category field when clicked", async () => {
    await page.getByRole("button", { name: /suggested:\s*transport/i }).click();
    await expect(page.getByRole("dialog").getByLabel("Category")).toHaveValue("c1");
  });

  test.afterAll(async () => {
    await context.close();
  });
});
