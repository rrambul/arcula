import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Transactions - Search, Filters & Tags", () => {
  let apiMock: ApiMock;

  const baseTx = {
    description: null,
    creditCardId: null,
    installmentPurchaseId: null,
    installmentNumber: null,
    recurringGroupId: null,
    recurrenceFrequency: null,
    fundId: null,
    creditCardName: null,
    userId: "user-123",
    date: "2026-06-05",
    createdAt: "2026-06-05",
    updatedAt: "2026-06-05",
  };

  const mockCategories = [
    {
      id: "cat-1",
      name: "Food",
      type: "EXPENSE",
      icon: null,
      color: "#f00",
      userId: "u",
      budgetGroupId: null,
    },
    {
      id: "cat-2",
      name: "Entertainment",
      type: "EXPENSE",
      icon: null,
      color: "#00f",
      userId: "u",
      budgetGroupId: null,
    },
  ];

  const mockTransactions = [
    {
      ...baseTx,
      id: "t1",
      title: "Grocery shopping",
      amount: 150,
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
      categoryId: "cat-1",
      tags: ["groceries"],
    },
    {
      ...baseTx,
      id: "t2",
      title: "Netflix",
      amount: 40,
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      categoryId: "cat-2",
      tags: ["subscription"],
    },
    {
      ...baseTx,
      id: "t3",
      title: "Restaurant",
      amount: 90,
      type: TransactionType.EXPENSE,
      status: TransactionStatus.OVERDUE,
      categoryId: "cat-1",
      tags: [],
    },
  ];

  // The page shows a load error instead of the list when the month's summary
  // fails, so it is mocked like the rows.
  const mockSummary = {
    month: "2026-06",
    totalIncome: 0,
    totalExpenses: 280,
    totalInvestments: 0,
    balance: -280,
    plannedVsRealized: {
      plannedExpenses: 40,
      realizedExpenses: 150,
      plannedIncome: 0,
      realizedIncome: 0,
      overdueExpenses: 90,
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
    await apiMock.mockFunds([]);
    await page.goto("/transactions");
    await page
      .getByRole("heading", { name: /transactions/i })
      .first()
      .waitFor({ state: "visible" });
  });

  test("shows a tag badge on a transaction", async () => {
    await expect(page.getByText("groceries")).toBeVisible();
  });

  test("search filters by title", async () => {
    await page.getByRole("searchbox").fill("Netflix");
    await expect(page.getByText("Netflix")).toBeVisible();
    await expect(page.getByText("Grocery shopping")).toHaveCount(0);
    await page.getByRole("searchbox").fill("");
  });

  test("search matches tags", async () => {
    await page.getByRole("searchbox").fill("subscription");
    await expect(page.getByText("Netflix")).toBeVisible();
    await expect(page.getByText("Restaurant")).toHaveCount(0);
    await page.getByRole("searchbox").fill("");
  });

  test("status filter narrows results", async () => {
    await page.getByLabel(/status/i).selectOption(TransactionStatus.OVERDUE);
    await expect(page.getByText("Restaurant")).toBeVisible();
    await expect(page.getByText("Netflix")).toHaveCount(0);
    await page.getByLabel(/status/i).selectOption("ALL");
  });

  test("category filter narrows results", async () => {
    await page.getByLabel(/category/i).selectOption("cat-2");
    await expect(page.getByText("Netflix")).toBeVisible();
    await expect(page.getByText("Grocery shopping")).toHaveCount(0);
    await page.getByLabel(/category/i).selectOption("ALL");
  });

  test("exposes CSV and PDF exports in the More actions menu", async () => {
    await page.getByRole("button", { name: "More actions" }).click();
    await expect(page.getByRole("menuitem", { name: /export csv/i })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /export pdf/i })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test.afterAll(async () => {
    await context.close();
  });
});
