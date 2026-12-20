import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("AI Budget Recommendations", () => {
  let apiMock: ApiMock;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    await apiMock.mockCategories([]);
    await apiMock.mockBudgetGroups([
      {
        id: "g1",
        name: "Fixed",
        icon: null,
        color: null,
        monthlyTarget: 1000,
        sourceType: "CATEGORIES",
        userId: "u",
        categories: [],
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
      },
    ]);
    await apiMock.mock("**/api/budget-recommendations**", {
      month: "2026-06",
      generatedAt: "2026-06-30T00:00:00Z",
      recommendations: [
        {
          budgetGroupId: "g1",
          name: "Fixed",
          currentTarget: 1000,
          recommendedTarget: 900,
          rationale: "You consistently spend under target.",
        },
      ],
    });

    await page.goto("/budget-groups");
    await page
      .getByRole("heading", { name: /budgets/i })
      .first()
      .waitFor({ state: "visible" });
  });

  test("shows the recommendations card with a suggest button", async () => {
    await expect(page.getByRole("button", { name: /suggest targets/i })).toBeVisible();
  });

  test("generates recommendations and applies one", async () => {
    await page.getByRole("button", { name: /suggest targets/i }).click();
    await expect(page.getByText("You consistently spend under target.")).toBeVisible();
    await page.getByRole("button", { name: /^use as default$/i }).click();
    await expect(page.getByText(/default updated/i)).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
  });
});
