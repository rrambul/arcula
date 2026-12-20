import { test, expect, Page, BrowserContext, Request } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";
import { ListPagePO } from "../page-objects";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Purchase Wishlist - Reorder & move between months", () => {
  const baseItem = {
    description: null,
    purchased: false,
    userId: "user-123",
    createdAt: "2026-05-01",
    updatedAt: "2026-05-01",
  };

  // Interleaved categories so the drag must preserve the hidden (long-term)
  // item's global slot. Both short-term items are in July so the first drag
  // is a pure within-month reorder.
  const mockWishlistItems = [
    {
      ...baseItem,
      id: "wish-1",
      title: "New Monitor",
      price: 2500,
      category: "SHORT_TERM",
      plannedDate: "2026-07-01",
      position: 0,
    },
    {
      ...baseItem,
      id: "wish-2",
      title: "Electric Car",
      price: 150000,
      category: "LONG_TERM",
      plannedDate: "2027-06-01",
      position: 1,
    },
    {
      ...baseItem,
      id: "wish-3",
      title: "Standing Desk",
      price: 1800,
      category: "SHORT_TERM",
      plannedDate: "2026-07-15",
      position: 2,
    },
  ];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    const apiMock = new ApiMock(page);
    await apiMock.mockFunds([]);

    // Stateful wishlist mock: PATCH /reorder persists positions and PATCH /:id
    // persists planned-date moves, so refetches return the updated data.
    let currentItems = mockWishlistItems.map((item) => ({ ...item }));
    await page.route("**/api/purchase-wishlist**", (route) => {
      const request = route.request();
      if (request.method() === "PATCH" && request.url().includes("/reorder")) {
        const { orderedIds } = request.postDataJSON() as { orderedIds: string[] };
        currentItems = currentItems.map((item) => ({
          ...item,
          position: orderedIds.indexOf(item.id),
        }));
        return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      }
      const idMatch =
        request.method() === "PATCH" && request.url().match(/purchase-wishlist\/(wish-\d+)$/);
      if (idMatch) {
        const body = request.postDataJSON() as { plannedDate?: string };
        currentItems = currentItems.map((item) =>
          item.id === idMatch[1] && body.plannedDate
            ? { ...item, plannedDate: body.plannedDate }
            : item,
        );
        const updated = currentItems.find((item) => item.id === idMatch[1])!;
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(updated),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(currentItems),
      });
    });

    const listPage = new ListPagePO(page, /wishlist/i);
    await listPage.goto("/purchase-wishlist");
    await listPage.expectItemsVisible("New Monitor", "Standing Desk");
  });

  test.describe("when user drags the last short-term item onto the first within a month", () => {
    let reorderRequest: Request;

    test.beforeAll(async () => {
      const handles = page.getByRole("button", { name: "Drag to reorder" });
      const sourceBox = (await handles.nth(1).boundingBox())!;
      const targetBox = (await handles.nth(0).boundingBox())!;

      const reorderRequestPromise = page.waitForRequest(
        (request) =>
          request.url().includes("/api/purchase-wishlist/reorder") && request.method() === "PATCH",
      );

      await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
      await page.mouse.down();
      // Exceed the pointer sensor's activation distance before heading to the target.
      await page.mouse.move(
        sourceBox.x + sourceBox.width / 2,
        sourceBox.y + sourceBox.height / 2 - 10,
        { steps: 5 },
      );
      await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
        steps: 15,
      });
      await page.mouse.up();

      reorderRequest = await reorderRequestPromise;
    });

    test("sends the full global order, keeping the hidden long-term item in its slot", () => {
      expect(reorderRequest.postDataJSON()).toEqual({ orderedIds: ["wish-3", "wish-2", "wish-1"] });
    });

    test("shows the dragged item first under the month header", async () => {
      const rows = page.locator(".divide-y > div");
      // Row 0 is the July section header.
      await expect(rows.nth(0)).toContainText("Jul 2026");
      await expect(rows.nth(1)).toContainText("Standing Desk");
      await expect(rows.nth(2)).toContainText("New Monitor");
    });
  });

  test.describe("when user drags an item onto the next-month drop zone", () => {
    let moveRequest: Request;

    test.beforeAll(async () => {
      // New Monitor is now the last July item; drag it onto the trailing
      // "next month" zone that appears while dragging.
      const handles = page.getByRole("button", { name: "Drag to reorder" });
      const sourceBox = (await handles.nth(1).boundingBox())!;

      const moveRequestPromise = page.waitForRequest(
        (request) =>
          /purchase-wishlist\/wish-1$/.test(request.url()) && request.method() === "PATCH",
      );

      await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        sourceBox.x + sourceBox.width / 2,
        sourceBox.y + sourceBox.height / 2 + 10,
        { steps: 5 },
      );
      const zoneBox = (await page.getByText("Drop here to move to Aug 2026").boundingBox())!;
      await page.mouse.move(sourceBox.x + sourceBox.width / 2, zoneBox.y + zoneBox.height / 2, {
        steps: 15,
      });
      await page.mouse.up();

      moveRequest = await moveRequestPromise;
    });

    test("patches the item with the next month, keeping the day", () => {
      expect(moveRequest.postDataJSON()).toEqual({ plannedDate: "2026-08-01" });
    });

    test("shows the item under the new month section", async () => {
      await expect(page.getByText("Moved to Aug 2026")).toBeVisible();
      const rows = page.locator(".divide-y > div");
      await expect(rows.nth(0)).toContainText("Jul 2026");
      await expect(rows.nth(1)).toContainText("Standing Desk");
      await expect(rows.nth(2)).toContainText("Aug 2026");
      await expect(rows.nth(3)).toContainText("New Monitor");
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
