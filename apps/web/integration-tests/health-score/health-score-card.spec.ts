import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Financial Health Score", () => {
  let apiMock: ApiMock;

  const summary = {
    month: "2026-06",
    totalIncome: 5000,
    totalExpenses: 3000,
    totalInvestments: 500,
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
    await apiMock.mock("**/api/health-score**", {
      month: "2026-06",
      score: 82,
      rating: "excellent",
      components: [
        { key: "savings", score: 100 },
        { key: "bills", score: 100 },
        { key: "investing", score: 100 },
      ],
      summary: "Strong month — keep it up.",
      generatedAt: "2026-06-30T00:00:00Z",
    });
    // The AI cards live on the AI Review page (moved off the dashboard in 0.17.0).
    await page.goto("/review");
    await page.getByRole("heading", { name: "AI Review", level: 1 }).waitFor({ state: "visible" });
  });

  test("shows the health score card with an analyze button", async () => {
    await expect(page.getByRole("button", { name: "Analyze", exact: true })).toBeVisible();
  });

  test("computes and displays the score on click", async () => {
    await page.getByRole("button", { name: "Analyze", exact: true }).click();
    await expect(page.getByText("82")).toBeVisible();
    await expect(page.getByText("Excellent")).toBeVisible();
    await expect(page.getByText("Strong month — keep it up.")).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
  });
});
