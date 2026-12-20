import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Transactions - Create", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;

  const mockCategories = [
    {
      id: "cat-1",
      name: "Food",
      type: "EXPENSE",
      color: "#FF6B6B",
      icon: "utensils",
      userId: "user-123",
    },
  ];

  const mockSummary = {
    month: "2026-05",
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
  };

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);

    await apiMock.mockCategories(mockCategories);
    await apiMock.mockCreditCards([]);
    await apiMock.mockTransactions([]);
    await apiMock.mockMonthlySummary(mockSummary);
    await apiMock.mock("**/api/funds**", []);
  });

  test.describe("when user views transactions page", () => {
    test.beforeAll(async () => {
      await page.goto("/transactions");
      await page.waitForLoadState("networkidle");
    });

    test.describe("and clicks Add button", () => {
      test.beforeAll(async () => {
        // Exact name: a loose /add/i also matches the sidebar's "Quick add".
        await page.getByRole("button", { name: "Add transaction", exact: true }).first().click();
        await dialog.waitForOpen();
      });

      test("opens the new transaction dialog", async () => {
        await expect(dialog.self).toBeVisible();
      });

      test("reveals frequency options when marked recurring", async () => {
        await page.getByLabel(/repeat this transaction/i).check();
        const frequency = page.getByLabel(/frequency/i);
        await expect(frequency).toBeVisible();
        await expect(frequency.getByRole("option", { name: /monthly/i })).toHaveCount(1);
        await expect(frequency.getByRole("option", { name: /yearly/i })).toHaveCount(1);
        await expect(page.getByLabel(/repeat until/i)).toBeVisible();
      });

      test("supports adding tags", async () => {
        await expect(page.getByLabel(/^tags$/i)).toBeVisible();
      });
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
