import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { DashboardPO, SidebarPO } from "../page-objects";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Dashboard - Overview", () => {
  let apiMock: ApiMock;
  let dashboard: DashboardPO;
  let sidebar: SidebarPO;

  const mockMonthlySummary = {
    month: "2026-05",
    totalIncome: 5000,
    totalExpenses: 3500,
    totalInvestments: 0,
    balance: 1500,
    plannedVsRealized: {
      plannedExpenses: 3800,
      realizedExpenses: 3500,
      plannedIncome: 5200,
      realizedIncome: 5000,
      overdueExpenses: 0,
      overdueIncome: 0,
    },
    expensesByCategory: [
      { categoryId: "cat-1", categoryName: "Food", color: "#FF6B6B", total: 2000 },
      { categoryId: "cat-2", categoryName: "Transport", color: "#4ECDC4", total: 1500 },
    ],
    receivablesByCategory: [
      { categoryId: "cat-3", categoryName: "Salary", color: "#95E1D3", total: 5000 },
    ],
    budgetGroupSummary: [],
  };

  const cdiYield = {
    annualRate: 0.1425,
    invested: 10000,
    projectedTotal12m: 11425,
    projectedYield12m: 1425,
    effectiveRate12m: 0.1425,
    rateDate: "2026-05-01",
    isLive: false,
  };

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dashboard = new DashboardPO(page);
    sidebar = new SidebarPO(page);

    await apiMock.mockMonthlySummary(mockMonthlySummary);
    await apiMock.mockCategories([]);
    await apiMock.mockTransactions([]);
    await apiMock.mock("**/api/summary/trend**", []);
    await apiMock.mock("**/api/investments/summary**", {
      month: "2026-05",
      totalActive: 10000,
      totalPlanned: 2000,
      totalAllPlanned: 2000,
      projectedTotal: 10500,
      activeCount: 2,
      plannedCount: 1,
      allPlannedCount: 1,
      activeCdiYield: cdiYield,
      plannedCdiYield: cdiYield,
    });
    await apiMock.mock("**/api/funds**", []);
  });

  test.describe("when user views dashboard", () => {
    test.beforeAll(async () => {
      await dashboard.goto();
    });

    test("displays dashboard heading", async () => {
      await expect(dashboard.heading).toBeVisible();
    });

    test("displays summary cards", async () => {
      await dashboard.expectSummaryCardsVisible();
    });
  });

  test.describe("when user navigates to transactions", () => {
    test.beforeAll(async () => {
      await sidebar.navigateTo("transactions");
    });

    test("navigates to transactions page", async () => {
      await expect(page).toHaveURL(/\/transactions/);
    });

    test("displays transactions heading", async () => {
      await expect(page.getByRole("heading", { name: /transactions/i })).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
