import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

const CATEGORY_ID = "11111111-1111-1111-1111-111111111111";

test.describe("Import - CSV statement", () => {
  let apiMock: ApiMock;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    // The page's coachmark tour auto-starts on a first visit and its overlay
    // swallows every click — mark it as already seen before the app boots.
    await context.addInitScript(() => {
      window.localStorage.setItem("arcula:guides:tours-seen", JSON.stringify(["import"]));
    });
    page = await context.newPage();
    apiMock = new ApiMock(page);

    await apiMock.mockCategories([
      { id: CATEGORY_ID, name: "Shopping", type: "EXPENSE", icon: null, color: null },
    ]);
    await apiMock.mockCreditCards([]);
    await apiMock.mockTransactions([]);

    // AI preview: one expense row with a suggested category and a detected installment.
    await apiMock.mock("**/api/import/preview", {
      rows: [
        {
          id: "0",
          date: "2026-06-01",
          title: "NETSHOES",
          description: null,
          amount: 50,
          type: "EXPENSE",
          suggestedCategoryId: CATEGORY_ID,
          suggestedCategoryName: "Shopping",
          installment: { number: 3, total: 10 },
          duplicate: false,
        },
      ],
      detectedCard: null,
      warnings: [],
      aiAssisted: true,
    });
    await apiMock.mock("**/api/import/commit", {
      transactionsCreated: 1,
      installmentPurchasesCreated: 0,
      cardCreated: false,
    });

    await page.goto("/import");
    await page
      .getByRole("heading", { name: /import csv/i })
      .first()
      .waitFor({ state: "visible" });
  });

  test("uploads a CSV, reviews the parsed rows, and commits the import", async () => {
    // Upload a statement CSV.
    // The heading is server-rendered, so a pick made before hydration is lost: retry it.
    const analyze = page.getByRole("button", { name: /analyze file/i });
    await expect(async () => {
      await page.locator('input[type="file"]').setInputFiles({
        name: "statement.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("date,title,amount\n2026-06-01,NETSHOES PARCELA 03/10,50.00\n"),
      });
      await expect(analyze).toBeEnabled({ timeout: 1000 });
    }).toPass();
    await analyze.click();

    // Review step: the parsed row and its installment badge are shown.
    await expect(page.getByText("NETSHOES")).toBeVisible();
    await expect(page.getByText("3/10")).toBeVisible();

    // Commit.
    await page.getByRole("button", { name: /import 1 transaction$/i }).click();
    await expect(page.getByText(/import complete/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /view transactions for/i })).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
  });
});
