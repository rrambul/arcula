import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Purchase Wishlist - List", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;

  const mockWishlistItems = [
    {
      id: "wish-1",
      title: "New Monitor",
      description: "4K ultrawide for productivity",
      price: 2500,
      category: "SHORT_TERM",
      purchased: false,
      plannedDate: "2026-07-01",
      position: 0,
      userId: "user-123",
      createdAt: "2026-05-01",
      updatedAt: "2026-05-01",
    },
    {
      id: "wish-2",
      title: "Standing Desk",
      description: null,
      price: 1800,
      category: "SHORT_TERM",
      purchased: false,
      plannedDate: "2026-08-01",
      position: 1,
      userId: "user-123",
      createdAt: "2026-05-02",
      updatedAt: "2026-05-02",
    },
    {
      id: "wish-3",
      title: "Electric Car",
      description: "Long-term savings goal",
      price: 150000,
      category: "LONG_TERM",
      purchased: false,
      plannedDate: "2027-06-01",
      position: 2,
      userId: "user-123",
      createdAt: "2026-05-03",
      updatedAt: "2026-05-03",
    },
  ];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);
    await apiMock.mockWishlist(mockWishlistItems);
  });

  test.describe("when user views the purchase wishlist page", () => {
    let listPage: ListPagePO;

    test.beforeAll(async () => {
      listPage = new ListPagePO(page, /wishlist/i);
      await listPage.goto("/purchase-wishlist");
    });

    test("displays wishlist heading", async () => {
      await listPage.expectHeadingVisible();
    });

    test("displays short-term wishlist items", async () => {
      await listPage.expectItemsVisible("New Monitor", "Standing Desk");
    });

    test("displays add item button", async () => {
      await listPage.expectAddButtonVisible();
    });
  });

  test.describe("when user clicks add item button", () => {
    test.beforeAll(async () => {
      await page
        .getByRole("button", { name: /add item/i })
        .first()
        .click();
      await dialog.waitForOpen();
    });

    test("opens the wishlist form dialog", async () => {
      await expect(dialog.self).toBeVisible();
    });

    test("displays item and price fields", async () => {
      await expect(page.getByRole("textbox", { name: /item/i })).toBeVisible();
      await expect(page.getByLabel(/price/i)).toBeVisible();
    });

    test.describe("and submits with negative price", () => {
      test.beforeAll(async () => {
        await page.getByRole("textbox", { name: /item/i }).fill("Test Item");
        await page.getByLabel(/price/i).fill("-1");
        await page.getByRole("button", { name: /create|save|add/i }).click();
      });

      test("displays validation error", async () => {
        await expect(page.getByText(/price|must be positive|greater|too small/i)).toBeVisible();
      });
    });

    test.describe("and submits a valid item", () => {
      test.beforeAll(async () => {
        await page.getByRole("textbox", { name: /item/i }).fill("Mechanical Keyboard");
        await page.getByLabel(/price/i).fill("600");
        await page.getByRole("button", { name: /create|save|add/i }).click();
      });

      test("shows a success toast and closes the dialog", async () => {
        await expect(page.getByText("Wishlist item created")).toBeVisible();
        await expect(dialog.self).toBeHidden();
      });
    });
  });

  test.describe("when user deletes an item", () => {
    test.beforeAll(async () => {
      await page.getByRole("button", { name: /add item/i }).waitFor({ state: "visible" });
      // Delete sits in the row's "More actions" menu.
      await page.getByRole("button", { name: "More actions for New Monitor" }).click();
      await page.getByRole("menuitem", { name: "Delete" }).click();
    });

    test("confirms deletion and shows a success toast", async () => {
      await page.getByRole("button", { name: /^delete$/i }).click();
      await expect(page.getByText("Wishlist item deleted")).toBeVisible();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
