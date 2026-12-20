import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("AI Cashflow Forecast", () => {
  let apiMock: ApiMock;

  const summary = {
    month: "2026-06",
    totalIncome: 5000,
    totalExpenses: 3000,
    totalInvestments: 0,
    balance: 2000,
    plannedVsRealized: {
      plannedExpenses: 1000,
      realizedExpenses: 2000,
      plannedIncome: 1500,
      realizedIncome: 3500,
      overdueExpenses: 0,
      overdueIncome: 0,
    },
    expensesByCategory: [],
    receivablesByCategory: [],
    budgetGroupSummary: [],
  };

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    await apiMock.mockCategories([]);
    await apiMock.mockTransactions([]);
    await apiMock.mock("**/api/summary**", summary);
    await apiMock.mock("**/api/investments/summary**", {
      totalActive: 0,
      totalAllPlanned: 0,
      activeCount: 0,
      allPlannedCount: 0,
      activeCdiYield: { projectedYield12m: 0, annualRate: 0, isLive: false },
      plannedCdiYield: { projectedYield12m: 0, annualRate: 0, isLive: false },
    });
    await apiMock.mock("**/api/cashflow-forecast**", {
      month: "2026-06",
      currentPosition: 1500,
      expectedInflows: 1500,
      expectedOutflows: 1000,
      projectedEndBalance: 2000,
      forecast: [
        { month: "2026-07", projectedBalance: 2200 },
        { month: "2026-08", projectedBalance: 1800 },
      ],
      summary: "You are on track for a small surplus.",
      generatedAt: "2026-06-30T00:00:00Z",
    });
    // The AI cards live on the AI Review page (moved off the dashboard in 0.17.0).
    await page.goto("/review");
    await page.getByRole("heading", { name: "AI Review", level: 1 }).waitFor({ state: "visible" });
  });

  test("shows the cashflow card with a project button", async () => {
    await expect(page.getByRole("button", { name: /project balance/i })).toBeVisible();
  });

  test("projects and displays the forecast on click", async () => {
    await page.getByRole("button", { name: /project balance/i }).click();
    await expect(page.getByText(/projected by month end/i)).toBeVisible();
    await expect(page.getByText("You are on track for a small surplus.")).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
  });
});
