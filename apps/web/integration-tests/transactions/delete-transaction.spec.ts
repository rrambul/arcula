import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Transactions - Delete", () => {
  let apiMock: ApiMock;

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

  const mockTransactions = [
    {
      id: "del-1",
      title: "Single delete",
      description: null,
      amount: 50,
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
      categoryId: "cat-1",
      creditCardId: null,
      installmentPurchaseId: null,
      installmentNumber: null,
      recurringGroupId: null,
      fundId: null,
      creditCardName: null,
      tags: [],
      date: "2026-05-02",
      userId: "user-123",
      createdAt: "2026-05-02",
      updatedAt: "2026-05-02",
    },
  ];

  const mockSummary = {
    month: "2026-05",
    totalIncome: 0,
    totalExpenses: 50,
    totalInvestments: 0,
    balance: -50,
    plannedVsRealized: {
      plannedExpenses: 0,
      realizedExpenses: 50,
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

    await apiMock.mockCategories(mockCategories);
    await apiMock.mockTransactions(mockTransactions);
    await apiMock.mockMonthlySummary(mockSummary);
    await apiMock.mockCreditCards([]);
    await apiMock.mock("**/api/funds**", []);
  });

  test.describe("when user views transactions page", () => {
    test.beforeAll(async () => {
      await page.goto("/transactions");
      await page.waitForLoadState("networkidle");
    });

    test("displays the transaction", async () => {
      await expect(page.getByText("Single delete")).toBeVisible();
    });

    test("keeps delete in the row's menu, not as a bin on the row", async () => {
      await expect(page.getByRole("button", { name: "Delete: Single delete" })).toHaveCount(0);
      await page.getByRole("button", { name: "More actions for Single delete" }).click();
      await expect(page.getByRole("menuitem", { name: "Delete: Single delete" })).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
