import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Installments - List", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;

  const mockInstallments = [
    {
      id: "inst-1",
      title: "New Laptop",
      totalAmount: 3000,
      numInstallments: 6,
      firstInstallmentDate: "2026-04-01",
      userId: "user-123",
      categoryId: "11111111-1111-1111-1111-111111111111",
      creditCardId: null,
      transactions: [
        {
          id: "tx-1",
          installmentNumber: 1,
          amount: 500,
          date: "2026-04-01",
          status: "PAID",
          title: "New Laptop 1/6",
        },
        {
          id: "tx-2",
          installmentNumber: 2,
          amount: 500,
          date: "2026-05-01",
          status: "PAID",
          title: "New Laptop 2/6",
        },
      ],
      paidCount: 2,
      createdAt: "2026-04-01",
      updatedAt: "2026-04-01",
    },
  ];

  const mockCategories = [
    {
      id: "11111111-1111-1111-1111-111111111111",
      name: "Electronics",
      type: "EXPENSE",
      icon: "laptop",
      color: "#FF6B6B",
    },
  ];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      serviceWorkers: "block",
      storageState: AUTH_STATE_PATH,
      // Manual contexts must pin the locale — a pt-BR system locale renders the
      // app in Portuguese and every English selector below misses.
      locale: "en-US",
    });
    // The page's coachmark tour auto-starts on a first visit and its overlay
    // swallows every click — mark it as already seen before the app boots.
    await context.addInitScript(() => {
      window.localStorage.setItem("arcula:guides:tours-seen", JSON.stringify(["installments"]));
    });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);
    await apiMock.mock("**/api/installment-purchases**", mockInstallments);
    await apiMock.mockCategories(mockCategories);
    await apiMock.mockCreditCards([]);
    await apiMock.mock("**/api/funds**", []);
  });

  test.describe("when user views installments page", () => {
    let listPage: ListPagePO;

    test.beforeAll(async () => {
      listPage = new ListPagePO(page, /installments/i);
      await listPage.goto("/installments");
    });

    test("displays installments heading", async () => {
      await listPage.expectHeadingVisible();
    });

    test("displays installment purchase", async () => {
      await listPage.expectItemVisible("New Laptop");
    });

    test("displays new installment button", async () => {
      await listPage.expectAddButtonVisible();
    });

    test("opens on the table view by default", async () => {
      await expect(page.getByRole("table")).toBeVisible();
    });

    test("can switch to the by-month view", async () => {
      await page.getByRole("button", { name: "Month", exact: true }).click();
      await expect(page.getByRole("button", { name: "Month", exact: true })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    test("can switch to the table view and sort it by a column", async () => {
      await page.getByRole("button", { name: /^table$/i }).click();
      const table = page.getByRole("table");
      await expect(table).toBeVisible();
      await expect(table.getByRole("rowheader", { name: /New Laptop/ })).toBeVisible();

      await page.getByRole("button", { name: /sort by total/i }).click();
      await expect(page.getByRole("columnheader", { name: /sort by total/i })).toHaveAttribute(
        "aria-sort",
        "descending",
      );
    });

    test("reopens on the last view the user picked", async () => {
      await page.getByRole("button", { name: "Details", exact: true }).click();
      await expect(page.getByRole("table")).toBeHidden();
      await page.reload();
      // The card view is restored from localStorage instead of the table default.
      await expect(page.getByRole("button", { name: /payment timeline/i })).toBeVisible();
      await expect(page.getByRole("table")).toBeHidden();
    });
  });

  test.describe("when user opens the new installment dialog", () => {
    test.beforeAll(async () => {
      await page.getByRole("button", { name: "Details", exact: true }).click();
      await page.getByRole("button", { name: /new installment purchase/i }).click();
      await dialog.waitForOpen();
    });

    test("shows the installment form fields", async () => {
      await expect(dialog.self).toBeVisible();
      await expect(page.getByLabel(/title/i)).toBeVisible();
      await expect(page.getByLabel(/total amount/i)).toBeVisible();
      await expect(page.getByLabel(/number of installments/i)).toBeVisible();
    });

    test("creates the installment and shows a success toast", async () => {
      await dialog.self.getByLabel(/title/i).fill("New Phone");
      await dialog.self.getByLabel(/total amount/i).fill("1200");
      await dialog.self.getByLabel(/number of installments/i).fill("12");
      await dialog.self.getByLabel(/first installment date/i).fill("2026-07-01");
      await dialog.self.getByLabel(/category/i).selectOption({ label: "Electronics" });
      await page.getByRole("button", { name: /^create$/i }).click();
      await expect(page.getByText("Installment purchase created")).toBeVisible();
      await expect(dialog.self).toBeHidden();
    });
  });

  test.describe("when user deletes an installment", () => {
    test.beforeAll(async () => {
      await page
        .getByRole("button", { name: /new installment purchase/i })
        .waitFor({ state: "visible" });
      await page
        .getByRole("button", { name: /^actions for/i })
        .first()
        .click();
      await page.getByRole("menuitem", { name: /^delete$/i }).click();
    });

    test("opens the delete confirmation dialog", async () => {
      await expect(page.getByText(/delete installment purchase/i)).toBeVisible();
    });

    test("confirms deletion and shows a success toast", async () => {
      await page.getByRole("button", { name: /^delete$/i }).click();
      await expect(page.getByText("Purchase deleted")).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
