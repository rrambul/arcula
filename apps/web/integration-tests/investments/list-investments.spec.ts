import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Form, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";
import { InvestmentType } from "@arcula/shared-types";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Investments - List", () => {
  let apiMock: ApiMock;
  let form: Form;
  let dialog: Dialog;

  const mockInvestments = [
    {
      id: "inv-1",
      name: "Treasury Direct SELIC",
      type: InvestmentType.TREASURY,
      amount: 10000,
      date: "2026-04-01",
      isPlanned: false,
      parentId: null,
      userId: "user-123",
      description: null,
      createdAt: "2026-04-01",
      updatedAt: "2026-04-01",
    },
    {
      id: "inv-2",
      name: "CDB Bank XYZ",
      type: InvestmentType.FIXED_INCOME,
      amount: 5000,
      date: "2026-05-01",
      isPlanned: true,
      parentId: null,
      userId: "user-123",
      description: null,
      createdAt: "2026-05-01",
      updatedAt: "2026-05-01",
    },
  ];

  const cdiYield = {
    annualRate: 0.1425,
    invested: 10000,
    projectedTotal12m: 11425,
    projectedYield12m: 1425,
    effectiveRate12m: 0.1425,
    rateDate: "2026-05-01",
    isLive: false,
  };

  const mockInvestmentSummary = {
    month: "2026-05",
    totalActive: 10000,
    totalPlanned: 5000,
    totalAllPlanned: 5000,
    projectedTotal: 15000,
    activeCount: 1,
    plannedCount: 1,
    allPlannedCount: 1,
    activeCdiYield: cdiYield,
    plannedCdiYield: cdiYield,
  };

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    form = new Form(page);
    dialog = new Dialog(page);
    await apiMock.mockInvestments(mockInvestments);
    await apiMock.mock("**/api/investments/summary**", mockInvestmentSummary);
  });

  test.describe("when user views investments page", () => {
    let listPage: ListPagePO;

    test.beforeAll(async () => {
      listPage = new ListPagePO(page, /investments/i);
      await listPage.goto("/investments");
    });

    test("displays investments heading", async () => {
      await listPage.expectHeadingVisible();
    });

    test("displays investment list", async () => {
      await listPage.expectItemsVisible("Treasury Direct SELIC", "CDB Bank XYZ");
    });

    test("displays add investment button", async () => {
      await listPage.expectAddButtonVisible();
    });
  });

  test.describe("when user creates new investment", () => {
    test.describe("and clicks add investment button", () => {
      test.beforeAll(async () => {
        await page.getByRole("button", { name: "Add investment", exact: true }).click();
        await dialog.waitForOpen();
      });

      test("opens investment dialog", async () => {
        await expect(dialog.self).toBeVisible();
      });

      test("displays form fields", async () => {
        // Scoped to the dialog: the page's own type filter is also labeled "Type".
        await expect(dialog.self.getByLabel(/name/i)).toBeVisible();
        await expect(dialog.self.getByLabel(/type/i)).toBeVisible();
        await expect(dialog.self.getByLabel(/amount/i)).toBeVisible();
        await expect(dialog.self.getByLabel(/date/i)).toBeVisible();
      });
    });

    test.describe("and submits with zero amount", () => {
      test.beforeAll(async () => {
        await form.textInputFor("Name").fill("Test Investment");
        await form.textInputFor("Amount").fill("0");
        await page.getByRole("button", { name: /create|save/i }).click();
      });

      test("displays validation error", async () => {
        await expect(page.getByText("Enter an amount greater than zero")).toBeVisible();
      });
    });

    test.describe("and submits a valid investment", () => {
      test.beforeAll(async () => {
        await form.textInputFor("Name").fill("Tesouro IPCA 2035");
        await form.textInputFor("Amount").fill("2500");
        await page.getByRole("button", { name: /create|save/i }).click();
      });

      test("shows a success toast and closes the dialog", async () => {
        await expect(page.getByText("Investment created")).toBeVisible();
        await expect(dialog.self).toBeHidden();
      });
    });
  });

  test.describe("when user deletes an investment", () => {
    test.beforeAll(async () => {
      await page
        .getByRole("button", { name: "Add investment", exact: true })
        .waitFor({ state: "visible" });
      // Each card's actions sit in its always-visible "..." menu.
      await page
        .getByRole("button", { name: /^Actions for / })
        .first()
        .click();
      await page.getByRole("menuitem", { name: "Delete" }).click();
    });

    test("opens the delete confirmation dialog", async () => {
      await expect(page.getByText(/delete investment/i)).toBeVisible();
    });

    test("confirms deletion and shows a success toast", async () => {
      await page.getByRole("button", { name: /^delete$/i }).click();
      await expect(page.getByText("Investment deleted")).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
