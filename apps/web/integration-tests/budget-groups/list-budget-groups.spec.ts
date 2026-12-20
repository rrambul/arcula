import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Form, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Budget Groups - List", () => {
  let apiMock: ApiMock;
  let form: Form;
  let dialog: Dialog;
  let listPage: ListPagePO;

  const mockCategories = [
    {
      id: "cat-1",
      name: "Housing",
      type: "EXPENSE",
      icon: "home",
      color: "#6366f1",
      userId: "user-123",
      budgetGroupId: "bg-1",
    },
    {
      id: "cat-2",
      name: "Food",
      type: "EXPENSE",
      icon: "utensils",
      color: "#f97316",
      userId: "user-123",
      budgetGroupId: "bg-1",
    },
    {
      id: "cat-3",
      name: "Entertainment",
      type: "EXPENSE",
      icon: "gamepad",
      color: "#a855f7",
      userId: "user-123",
      budgetGroupId: "bg-2",
    },
  ];

  const mockBudgetGroups = [
    {
      id: "bg-1",
      userId: "user-123",
      name: "Fixed Costs",
      icon: "🏠",
      color: "#6366f1",
      monthlyTarget: 10000,
      position: 0,
      categoryIds: ["cat-1", "cat-2"],
      createdAt: "2026-05-01",
      updatedAt: "2026-05-01",
    },
    {
      id: "bg-2",
      userId: "user-123",
      name: "Lifestyle",
      icon: "🎮",
      color: "#a855f7",
      monthlyTarget: 4000,
      position: 1,
      categoryIds: ["cat-3"],
      createdAt: "2026-05-01",
      updatedAt: "2026-05-01",
    },
  ];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    form = new Form(page);
    dialog = new Dialog(page);
    listPage = new ListPagePO(page, /budgets/i);

    await apiMock.mockBudgetGroups(mockBudgetGroups);
    await apiMock.mockCategories(mockCategories);
  });

  test.describe("when user views the budget groups page", () => {
    test.beforeAll(async () => {
      await listPage.goto("/budget-groups");
    });

    test("displays budget groups heading", async () => {
      await listPage.expectHeadingVisible();
    });

    test("displays add button", async () => {
      await listPage.expectAddButtonVisible();
    });

    test("displays budget group names", async () => {
      await listPage.expectItemsVisible("Fixed Costs", "Lifestyle");
    });

    test("displays monthly target amounts", async () => {
      await expect(page.getByText(/10[.,]000/).first()).toBeVisible();
    });

    test("displays assigned category badges", async () => {
      await expect(page.getByText("Housing")).toBeVisible();
      await expect(page.getByText("Food")).toBeVisible();
      await expect(page.getByText("Entertainment")).toBeVisible();
    });

    test("displays group icons", async () => {
      await expect(page.getByText("🏠")).toBeVisible();
      await expect(page.getByText("🎮")).toBeVisible();
    });
  });

  test.describe("when user creates a new budget group", () => {
    test.describe("and clicks add button", () => {
      test.beforeAll(async () => {
        await page.getByRole("button", { name: /add budget/i }).click();
        await dialog.waitForOpen();
      });

      test("opens the new budget group dialog", async () => {
        await expect(dialog.self).toBeVisible();
      });

      test("displays form fields", async () => {
        await expect(page.getByLabel(/name/i)).toBeVisible();
        await expect(page.getByLabel(/monthly target/i)).toBeVisible();
      });

      test("offers the three source types", async () => {
        const source = page.getByLabel(/what this budget tracks/i);
        await expect(source).toBeVisible();
        await expect(source.getByRole("option", { name: /expense categories/i })).toHaveCount(1);
        await expect(source.getByRole("option", { name: /investments/i })).toHaveCount(1);
        await expect(source.getByRole("option", { name: /goal deposits/i })).toHaveCount(1);
      });
    });

    test.describe("and submits with empty name", () => {
      test.beforeAll(async () => {
        await form.textInputFor("Name").fill("");
        await page.getByRole("button", { name: /create/i }).click();
      });

      test("displays validation error", async () => {
        await expect(page.getByText("Enter a name")).toBeVisible();
      });
    });
  });

  test.describe("when user assigns categories", () => {
    test.beforeAll(async () => {
      await page.goto("/budget-groups");
      await page.getByText("Fixed Costs").waitFor({ state: "visible" });
      await page
        .getByRole("button", { name: /choose categories/i })
        .first()
        .click();
    });

    test("opens assign categories dialog", async () => {
      await expect(page.getByRole("dialog").getByText(/choose what/i)).toBeVisible();
    });

    test("displays expense categories as checkboxes", async () => {
      const dlg = page.getByRole("dialog");
      await expect(dlg.getByText("Housing")).toBeVisible();
      await expect(dlg.getByText("Food")).toBeVisible();
      await expect(dlg.getByText("Entertainment")).toBeVisible();
    });

    test("saves the category assignment", async () => {
      const dlg = page.getByRole("dialog");
      await dlg.getByText("Entertainment").click();
      await dlg.getByRole("button", { name: /^save$/i }).click();
      await expect(page.getByText("Selection saved")).toBeVisible();
    });
  });

  test.describe("when user deletes a budget group", () => {
    test.beforeAll(async () => {
      await page.getByText("Fixed Costs").waitFor({ state: "visible" });
      await page.getByLabel("Delete", { exact: true }).first().click();
    });

    test("opens the delete confirmation dialog", async () => {
      await expect(page.getByText(/its categories leave the budget/i)).toBeVisible();
    });

    test("confirms deletion and shows a success toast", async () => {
      await page.getByRole("button", { name: /^delete$/i }).click();
      await expect(page.getByText("Budget deleted")).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
