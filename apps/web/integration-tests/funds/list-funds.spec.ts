import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Funds - List", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;

  const mockFunds = [
    {
      id: "fund-1",
      name: "Emergency Fund",
      description: "For unexpected expenses",
      amount: 5000,
      targetAmount: 10000,
      deadline: "2026-12-31",
      totalAmount: 7000,
      spent: 1200,
      categoryId: null,
      date: "2026-04-01",
      isPlanned: false,
      parentId: null,
      userId: "user-123",
      contributions: [
        {
          id: "contrib-1",
          parentId: "fund-1",
          name: "Monthly contribution",
          amount: 2000,
          date: "2026-05-01",
          isPlanned: false,
          userId: "user-123",
          description: null,
          categoryId: null,
          createdAt: "2026-05-01",
          updatedAt: "2026-05-01",
        },
      ],
      createdAt: "2026-04-01",
      updatedAt: "2026-05-01",
    },
    {
      id: "fund-2",
      name: "Vacation Fund",
      description: null,
      amount: 3000,
      totalAmount: 3000,
      spent: 0,
      categoryId: null,
      date: "2026-03-01",
      isPlanned: true,
      parentId: null,
      userId: "user-123",
      contributions: [],
      createdAt: "2026-03-01",
      updatedAt: "2026-03-01",
    },
  ];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);
    await apiMock.mockFunds(mockFunds);
    await apiMock.mock("**/api/installment-purchases**", []);
  });

  test.describe("when user views the funds page", () => {
    let listPage: ListPagePO;

    test.beforeAll(async () => {
      listPage = new ListPagePO(page, /^goals$/i);
      await listPage.goto("/funds");
    });

    test("displays funds heading", async () => {
      await listPage.expectHeadingVisible();
    });

    test("displays fund cards", async () => {
      await listPage.expectItemsVisible("Emergency Fund", "Vacation Fund");
    });

    test("shows goal progress for a fund with a target", async () => {
      await expect(page.getByText("Goal progress")).toBeVisible();
      await expect(page.getByText("70%").first()).toBeVisible();
    });

    test("displays fund description", async () => {
      await listPage.expectItemVisible("For unexpected expenses");
    });

    test("displays create fund button", async () => {
      await listPage.expectAddButtonVisible();
    });
  });

  test.describe("when user clicks create fund button", () => {
    test.beforeAll(async () => {
      await page
        .getByRole("button", { name: /create goal|create$/i })
        .first()
        .click();
      await dialog.waitForOpen();
    });

    test("opens the fund form dialog", async () => {
      await expect(dialog.self).toBeVisible();
    });

    test("displays name and amount fields", async () => {
      // Scoped to the dialog: the page's help button text also mentions "amount".
      await expect(dialog.self.getByLabel(/name/i)).toBeVisible();
      await expect(dialog.self.getByLabel(/opening amount/i)).toBeVisible();
    });

    test("exposes goal target and deadline fields", async () => {
      await expect(dialog.self.getByLabel(/target amount/i)).toBeVisible();
      await expect(dialog.self.getByLabel(/deadline/i)).toBeVisible();
    });

    test.describe("and submits with empty name", () => {
      test.beforeAll(async () => {
        await dialog.self.getByLabel("Name").fill("");
        await dialog.self.getByLabel(/opening amount/i).fill("1000");
        await page.getByRole("button", { name: /create|save/i }).click();
      });

      test("displays validation error", async () => {
        await expect(page.getByText("Enter a name")).toBeVisible();
      });
    });

    test.describe("and submits a valid fund", () => {
      test.beforeAll(async () => {
        await dialog.self.getByLabel("Name").fill("Car Fund");
        await dialog.self.getByLabel(/opening amount/i).fill("2000");
        await page.getByRole("button", { name: /create|save/i }).click();
      });

      test("shows a success toast and closes the dialog", async () => {
        await expect(page.getByText("Goal created")).toBeVisible();
        await expect(dialog.self).toBeHidden();
      });
    });
  });

  test.describe("when user deletes a fund", () => {
    test.beforeAll(async () => {
      await page
        .getByRole("button", { name: /create goal|create$/i })
        .first()
        .waitFor({ state: "visible" });
      await page
        .getByRole("button", { name: /^Actions for / })
        .first()
        .click();
      await page.getByRole("menuitem", { name: "Delete" }).click();
    });

    test("confirms deletion and shows a success toast", async () => {
      await page.getByRole("button", { name: /^delete$/i }).click();
      await expect(page.getByText("Goal deleted")).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
