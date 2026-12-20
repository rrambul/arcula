import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Form, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";
import { CategoryType } from "@arcula/shared-types";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Categories - List", () => {
  let apiMock: ApiMock;
  let form: Form;
  let dialog: Dialog;

  const mockCategories = [
    {
      id: "cat-1",
      name: "Food",
      type: CategoryType.EXPENSE,
      icon: "utensils",
      color: "#FF6B6B",
      userId: "user-123",
    },
    {
      id: "cat-2",
      name: "Transport",
      type: CategoryType.EXPENSE,
      icon: "car",
      color: "#4ECDC4",
      userId: "user-123",
    },
    {
      id: "cat-3",
      name: "Salary",
      type: CategoryType.RECEIVABLE,
      icon: "dollar-sign",
      color: "#95E1D3",
      userId: "user-123",
    },
  ];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    form = new Form(page);
    dialog = new Dialog(page);
    await apiMock.mockCategories(mockCategories);
  });

  test.describe("when user views categories page", () => {
    let listPage: ListPagePO;

    test.beforeAll(async () => {
      listPage = new ListPagePO(page, /categories/i);
      await listPage.goto("/categories");
    });

    test("displays categories heading", async () => {
      await listPage.expectHeadingVisible();
    });

    test("displays all categories", async () => {
      await listPage.expectItemsVisible("Food", "Transport", "Salary");
    });

    test("displays add category button", async () => {
      await listPage.expectAddButtonVisible();
    });
  });

  test.describe("when user creates new category", () => {
    test.describe("and clicks add category button", () => {
      test.beforeAll(async () => {
        await page.getByRole("button", { name: /add category/i }).click();
        await dialog.waitForOpen();
      });

      test("opens category dialog", async () => {
        await expect(dialog.self).toBeVisible();
      });

      test("displays form fields", async () => {
        await expect(page.getByLabel(/name/i)).toBeVisible();
        await expect(page.getByLabel(/type/i)).toBeVisible();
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

    test.describe("and submits a valid category", () => {
      test.beforeAll(async () => {
        await form.textInputFor("Name").fill("Subscriptions");
        await page.getByRole("button", { name: /create/i }).click();
      });

      test("shows a success toast and closes the dialog", async () => {
        await expect(page.getByText("Category created")).toBeVisible();
        await expect(dialog.self).toBeHidden();
      });
    });
  });

  test.describe("when user deletes a category", () => {
    test.beforeAll(async () => {
      await page.getByRole("button", { name: /add category/i }).waitFor({ state: "visible" });
      await page.getByLabel("Delete").first().click();
    });

    test("opens the delete confirmation dialog", async () => {
      await expect(page.getByText(/no transaction uses this category/i)).toBeVisible();
    });

    test("confirms deletion and shows a success toast", async () => {
      await page.getByRole("button", { name: /^delete$/i }).click();
      await expect(page.getByText("Category deleted")).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
