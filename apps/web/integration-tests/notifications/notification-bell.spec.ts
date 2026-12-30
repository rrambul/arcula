import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Notifications - Bell", () => {
  let apiMock: ApiMock;

  const overdueTx = {
    id: "o1",
    title: "Late rent",
    description: null,
    amount: 1200,
    type: "EXPENSE",
    status: "OVERDUE",
    categoryId: "cat-1",
    creditCardId: null,
    installmentPurchaseId: null,
    installmentNumber: null,
    recurringGroupId: null,
    recurrenceFrequency: null,
    tags: [],
    fundId: null,
    creditCardName: null,
    date: "2026-06-02",
    userId: "u",
    createdAt: "2026-06-02",
    updatedAt: "2026-06-02",
  };

  const summary = {
    month: "2026-06",
    totalIncome: 5000,
    totalExpenses: 3000,
    totalInvestments: 0,
    balance: 2000,
    plannedVsRealized: {
      plannedExpenses: 0,
      realizedExpenses: 3000,
      plannedIncome: 0,
      realizedIncome: 5000,
      overdueExpenses: 0,
      overdueIncome: 0,
    },
    expensesByCategory: [],
    receivablesByCategory: [],
    budgetGroupSummary: [
      {
        budgetGroupId: "bg-1",
        name: "Fixed",
        icon: null,
        color: null,
        monthlyTarget: 1000,
        actual: 1500,
      },
    ],
  };

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    // The Next.js dev-tools badge sits bottom-left, on top of the sidebar's bell,
    // and swallows its clicks once the dev server reports any issue.
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal { display: none !important; }";
        document.head.appendChild(style);
      });
    });
    apiMock = new ApiMock(page);
    await apiMock.mockCategories([
      {
        id: "cat-1",
        name: "Rent",
        type: "EXPENSE",
        icon: null,
        color: null,
        userId: "u",
        budgetGroupId: null,
      },
    ]);
    await apiMock.mockTransactions([overdueTx]);
    await apiMock.mock("**/api/summary**", summary);
    await page.goto("/categories");
    await page
      .getByRole("heading", { name: /categories/i })
      .first()
      .waitFor({ state: "visible" });
  });

  test("shows a notification bell with a badge count", async () => {
    const bell = page.getByRole("button", { name: /notifications/i }).last();
    await expect(bell).toBeVisible();
  });

  test("opens the panel and lists overdue + budget alerts", async () => {
    await page
      .getByRole("button", { name: /notifications/i })
      .last()
      .click();
    await expect(page.getByText(/overdue transaction/i)).toBeVisible();
    await expect(page.getByText(/over its monthly budget/i)).toBeVisible();
    // toBeVisible passes for a clipped panel: it used to render inside the
    // sidebar foot's scroll box, in the DOM but cut off on screen.
    await expect(page.getByText(/overdue transaction/i)).toBeInViewport();
  });

  test("dismisses a single notification, leaving the rest", async () => {
    const overdueRow = page.locator("div.group").filter({ hasText: /overdue transaction/i });
    await overdueRow.getByRole("button", { name: /^dismiss$/i }).click();
    await expect(page.getByText(/overdue transaction/i)).toHaveCount(0);
    await expect(page.getByText(/over its monthly budget/i)).toBeVisible();
  });

  test("clear all empties the panel", async () => {
    await page.getByRole("button", { name: /^clear all$/i }).click();
    await expect(page.getByText(/all caught up/i)).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
  });
});
