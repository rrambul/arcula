import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Credit Cards - List", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;
  let listPage: ListPagePO;

  const mockCreditCards = [
    {
      id: "card-1",
      name: "Visa Gold",
      creditLimit: 5000,
      closingDay: 10,
      dueDay: 20,
      userId: "user-123",
    },
    {
      id: "card-2",
      name: "Mastercard Platinum",
      creditLimit: 10000,
      closingDay: 15,
      dueDay: 25,
      userId: "user-123",
    },
  ];

  // Amounts chosen so no text repeats a card's limit (getByText matches substrings).
  const mockStatements = [
    {
      creditCardId: "card-1",
      cycleStart: "2026-05-11",
      cycleEnd: "2026-06-10",
      dueDate: "2026-06-20",
      statementTotal: 450,
      statementPaid: 0,
      usedLimit: 1200,
      plannedPurchases: 0,
    },
    {
      creditCardId: "card-2",
      cycleStart: "2026-05-16",
      cycleEnd: "2026-06-15",
      dueDate: "2026-06-25",
      statementTotal: 0,
      statementPaid: 0,
      usedLimit: 2500,
      plannedPurchases: 0,
    },
  ];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);
    listPage = new ListPagePO(page, /credit cards/i);

    await apiMock.mockCreditCards(mockCreditCards);
    // Registered after the cards mock, so it wins for the statements URL.
    await apiMock.mock("**/api/credit-cards/statements**", mockStatements);
    await apiMock.mockTransactions([]);
    await apiMock.mock("**/api/installment-purchases**", []);
  });

  test.describe("when user views credit cards page", () => {
    test.beforeAll(async () => {
      await listPage.goto("/credit-cards");
    });

    test("displays credit cards heading", async () => {
      await listPage.expectHeadingVisible();
    });

    test("displays all credit cards", async () => {
      await listPage.expectItemsVisible("Visa Gold", "Mastercard Platinum");
    });

    test("displays card limits", async () => {
      await listPage.expectItemsVisible("R$5,000.00", "R$10,000.00");
    });

    test("displays each card's statement and available limit", async () => {
      await listPage.expectItemsVisible(
        "R$450.00 to pay",
        "R$3,800.00 available",
        "R$7,500.00 available",
      );
    });

    test("displays add card button", async () => {
      await listPage.expectAddButtonVisible();
    });
  });

  test.describe("when user creates new credit card", () => {
    test.describe("and clicks add card button", () => {
      test.beforeAll(async () => {
        await page.getByRole("button", { name: /add card/i }).click();
        await dialog.waitForOpen();
      });

      test("opens credit card dialog", async () => {
        await expect(dialog.self).toBeVisible();
      });

      test("displays form fields", async () => {
        // Scoped to the dialog: the page's help button text also mentions "closing day".
        await expect(dialog.self.getByLabel(/card name/i)).toBeVisible();
        await expect(dialog.self.getByLabel(/credit limit/i)).toBeVisible();
        await expect(dialog.self.getByLabel("Closing day", { exact: true })).toBeVisible();
        await expect(dialog.self.getByLabel("Due day", { exact: true })).toBeVisible();
      });
    });

    test.describe("and submits with zero limit", () => {
      test.beforeAll(async () => {
        await dialog.self.getByLabel(/card name/i).fill("Test");
        await dialog.self.getByLabel(/credit limit/i).fill("0");
        await dialog.self.getByLabel("Closing day", { exact: true }).fill("1");
        await dialog.self.getByLabel("Due day", { exact: true }).fill("10");
        await page.getByRole("button", { name: /create/i }).click();
      });

      test("displays validation error", async () => {
        await expect(page.getByText(/credit limit must be positive/i)).toBeVisible();
      });
    });

    test.describe("and submits a valid card", () => {
      test.beforeAll(async () => {
        await dialog.self.getByLabel(/card name/i).fill("Nubank");
        await dialog.self.getByLabel(/credit limit/i).fill("3000");
        await page.getByRole("button", { name: /create/i }).click();
      });

      test("shows a success toast and closes the dialog", async () => {
        await expect(page.getByText("Credit card created")).toBeVisible();
        await expect(dialog.self).toBeHidden();
      });
    });
  });

  test.describe("when user deletes a credit card", () => {
    test.beforeAll(async () => {
      await page.getByRole("button", { name: /add card/i }).waitFor({ state: "visible" });
      await page
        .getByRole("button", { name: /^actions for/i })
        .first()
        .click();
      await page.getByRole("menuitem", { name: /^delete$/i }).click();
    });

    test("opens the delete confirmation dialog", async () => {
      await expect(page.getByText(/delete credit card/i)).toBeVisible();
    });

    test("confirms deletion and shows a success toast", async () => {
      await page.getByRole("button", { name: /^delete$/i }).click();
      await expect(page.getByText("Credit card deleted")).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
