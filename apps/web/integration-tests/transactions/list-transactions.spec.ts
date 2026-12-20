import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Transactions - List", () => {
  let apiMock: ApiMock;
  let listPage: ListPagePO;

  const mockCategories = [
    {
      id: "cat-1",
      name: "Food",
      type: "EXPENSE",
      color: "#FF6B6B",
      icon: "utensils",
      userId: "user-123",
    },
    {
      id: "cat-2",
      name: "Salary",
      type: "RECEIVABLE",
      color: "#51CF66",
      icon: "dollar-sign",
      userId: "user-123",
    },
  ];

  const mockTransactions = [
    {
      id: "t1",
      title: "Grocery shopping",
      description: null,
      amount: 150.0,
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
      date: "2026-05-05",
      userId: "user-123",
      createdAt: "2026-05-05",
      updatedAt: "2026-05-05",
    },
    {
      id: "t2",
      title: "May Salary",
      description: null,
      amount: 5000.0,
      type: TransactionType.RECEIVABLE,
      status: TransactionStatus.RECEIVED,
      categoryId: "cat-2",
      creditCardId: null,
      installmentPurchaseId: null,
      installmentNumber: null,
      recurringGroupId: null,
      fundId: null,
      creditCardName: null,
      tags: [],
      date: "2026-05-01",
      userId: "user-123",
      createdAt: "2026-05-01",
      updatedAt: "2026-05-01",
    },
  ];

  const mockSummary = {
    month: "2026-05",
    totalIncome: 5000,
    totalExpenses: 150,
    totalInvestments: 0,
    balance: 4850,
    plannedVsRealized: {
      plannedExpenses: 0,
      realizedExpenses: 150,
      plannedIncome: 0,
      realizedIncome: 5000,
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
    listPage = new ListPagePO(page, /transactions/i);

    await apiMock.mockCategories(mockCategories);
    await apiMock.mockTransactions(mockTransactions);
    await apiMock.mockMonthlySummary(mockSummary);
    await apiMock.mockCreditCards([]);
    await apiMock.mock("**/api/funds**", []);
  });

  test.describe("when user views the transactions page", () => {
    test.beforeAll(async () => {
      await listPage.goto("/transactions");
    });

    test("displays transactions heading", async () => {
      await listPage.expectHeadingVisible();
    });

    test("displays add button", async () => {
      await listPage.expectAddButtonVisible();
    });

    test("displays expense transactions grouped by category", async () => {
      await listPage.expectItemVisible("Grocery shopping");
    });

    test("displays income tab", async () => {
      await expect(page.getByRole("tab", { name: /income/i })).toBeVisible();
    });

    test("switches to the table view and sorts it by a column", async () => {
      await page.getByRole("button", { name: "Table", exact: true }).click();
      const table = page.getByRole("table");
      await expect(table).toBeVisible();
      await expect(table.getByRole("rowheader", { name: /Grocery shopping/ })).toBeVisible();

      await page.getByRole("button", { name: /sort by amount/i }).click();
      await expect(page.getByRole("columnheader", { name: /sort by amount/i })).toHaveAttribute(
        "aria-sort",
        "descending",
      );

      // Back to the grouped view, which shows the category header again.
      await page.getByRole("button", { name: "Grouped", exact: true }).click();
      await expect(page.getByRole("button", { name: /Food/ })).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
