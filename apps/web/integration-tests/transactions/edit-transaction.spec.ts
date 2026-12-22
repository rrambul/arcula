import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Transactions - Edit", () => {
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

  const mockTransaction = {
    id: "tx-edit-1",
    title: "Old description",
    description: null,
    amount: 120.0,
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PLANNED,
    categoryId: "cat-1",
    creditCardId: null,
    installmentPurchaseId: null,
    installmentNumber: null,
    recurringGroupId: null,
    fundId: null,
    creditCardName: null,
    tags: [],
    date: "2026-05-10",
    userId: "user-123",
    createdAt: "2026-05-10",
    updatedAt: "2026-05-10",
  };

  const mockSummary = {
    month: "2026-05",
    totalIncome: 0,
    totalExpenses: 120,
    totalInvestments: 0,
    balance: -120,
    plannedVsRealized: {
      plannedExpenses: 120,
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
    await apiMock.mockTransactions([mockTransaction]);
    await apiMock.mockMonthlySummary(mockSummary);
    await apiMock.mockCreditCards([]);
    await apiMock.mock("**/api/funds**", []);
  });

  test.describe("when user views transactions page", () => {
    test.beforeAll(async () => {
      await page.goto("/transactions");
      await page.getByRole("heading", { name: /transactions/i }).waitFor({ state: "visible" });
      await page.getByRole("button", { name: /Food/ }).waitFor({ state: "visible" });

      const transactionTitle = page.getByText("Old description");
      if (!(await transactionTitle.isVisible())) {
        const categoryButton = page.locator("button", {
          has: page.getByText("Food", { exact: true }),
        });
        await categoryButton.click();
        await transactionTitle.waitFor({ state: "visible" });
      }
    });

    test.describe("and clicks edit on a transaction", () => {
      test.beforeAll(async () => {
        const transactionTitle = page.getByText("Old description");
        if (!(await transactionTitle.isVisible())) {
          await page.locator("button", { has: page.getByText("Food", { exact: true }) }).click();
          await transactionTitle.waitFor({ state: "visible" });
        }
        // Edit and delete live in the row's "⋯" menu.
        await page.getByRole("button", { name: "More actions for Old description" }).click();
        await page.getByRole("menuitem", { name: "Edit: Old description" }).click();
        await dialog.waitForOpen();
      });

      test("displays edit dialog", async () => {
        await expect(dialog.self).toBeVisible();
      });
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
