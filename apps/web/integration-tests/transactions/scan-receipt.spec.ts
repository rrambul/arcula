import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

// 1x1 transparent PNG
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test.describe("Transactions - receipt scan", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);
    await apiMock.mockCategories([
      {
        id: "11111111-1111-1111-1111-111111111111",
        name: "Transport",
        type: "EXPENSE",
        icon: null,
        color: null,
      },
    ]);
    await apiMock.mockTransactions([]);
    await apiMock.mockCreditCards([]);
    await apiMock.mock("**/api/funds**", []);
    await apiMock.mockMonthlySummary({
      month: "2026-06",
      totalIncome: 0,
      totalExpenses: 0,
      totalInvestments: 0,
      balance: 0,
      plannedVsRealized: {
        plannedExpenses: 0,
        realizedExpenses: 0,
        plannedIncome: 0,
        realizedIncome: 0,
        overdueExpenses: 0,
        overdueIncome: 0,
      },
      expensesByCategory: [],
      receivablesByCategory: [],
      budgetGroupSummary: [],
    });
    await apiMock.mock("**/api/receipts/scan", {
      merchant: "Uber Trip",
      amount: 24.5,
      date: "2026-06-01",
      suggestedCategoryId: "11111111-1111-1111-1111-111111111111",
      suggestedCategoryName: "Transport",
    });

    await page.goto("/transactions");
    await page
      .getByRole("heading", { name: /transactions/i })
      .first()
      .waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Add transaction", exact: true }).first().click();
    await dialog.waitForOpen();
  });

  test("offers a scan receipt button", async () => {
    await expect(page.getByRole("button", { name: /scan receipt/i })).toBeVisible();
  });

  test("pre-fills fields and suggests a category from the scanned receipt", async () => {
    await page.locator('input[type="file"]').setInputFiles({
      name: "receipt.png",
      mimeType: "image/png",
      buffer: Buffer.from(PNG_BASE64, "base64"),
    });
    await expect(dialog.self.getByLabel(/title/i)).toHaveValue("Uber Trip");
    await expect(dialog.self.getByLabel(/amount/i)).toHaveValue("24.50");
    // category is suggested, not auto-selected
    await expect(page.getByRole("button", { name: /suggested:\s*transport/i })).toBeVisible();
    await expect(dialog.self.getByLabel(/category/i)).toHaveValue("");
  });

  test("applies the category only when the user clicks the suggestion", async () => {
    await page.getByRole("button", { name: /suggested:\s*transport/i }).click();
    await expect(dialog.self.getByLabel(/category/i)).toHaveValue(
      "11111111-1111-1111-1111-111111111111",
    );
  });

  test.afterAll(async () => {
    await context.close();
  });
});
