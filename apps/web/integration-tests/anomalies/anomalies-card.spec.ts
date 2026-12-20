import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("AI Anomaly Detection", () => {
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
    await apiMock.mock("**/api/anomalies**", {
      month: "2026-06",
      generatedAt: "2026-06-30T00:00:00Z",
      anomalies: [
        {
          transactionId: "t1",
          type: "duplicate",
          severity: "warning",
          title: "Spotify",
          amount: 20,
          message: "Possible duplicate charge this month.",
        },
      ],
    });
    // The AI cards live on the AI Review page (moved off the dashboard in 0.17.0).
    await page.goto("/review");
    await page.getByRole("heading", { name: "AI Review", level: 1 }).waitFor({ state: "visible" });
  });

  test("shows the anomalies card with a scan button", async () => {
    await expect(page.getByRole("button", { name: /scan transactions/i })).toBeVisible();
  });

  test("scans and displays a flagged anomaly", async () => {
    await page.getByRole("button", { name: /scan transactions/i }).click();
    await expect(page.getByText("Possible duplicate charge this month.")).toBeVisible();
    await expect(page.getByText("Spotify")).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
  });
});
