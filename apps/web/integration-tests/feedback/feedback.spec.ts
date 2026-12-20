import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Feedback - Submit", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      serviceWorkers: "block",
      storageState: AUTH_STATE_PATH,
    });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);

    // Mock before navigation. /categories is a light authenticated page that
    // renders the sidebar (where the feedback entry lives).
    await apiMock.mockCategories([]);
    await apiMock.mock("**/api/feedback", { id: "fb-1", type: "BUG", message: "ok" });

    await page.goto("/categories");
    await page
      .getByRole("heading", { level: 1, name: /categories/i })
      .waitFor({ state: "visible" });
  });

  test.describe('when the user opens "Send feedback" from the sidebar', () => {
    test.beforeAll(async () => {
      // Send feedback sits inside the sidebar's account block, which starts folded.
      await page.getByRole("button", { name: "Account & settings" }).first().click();
      await page.getByRole("button", { name: /send feedback/i }).click();
      await dialog.waitForOpen();
    });

    test("opens the feedback dialog", async () => {
      await expect(dialog.self).toBeVisible();
      await expect(page.getByRole("heading", { name: "Send feedback" })).toBeVisible();
    });

    test("offers a Feedback / Support / Bug type picker", async () => {
      await expect(page.getByRole("radio", { name: "Feedback" })).toBeVisible();
      await expect(page.getByRole("radio", { name: "Support" })).toBeVisible();
      await expect(page.getByRole("radio", { name: "Bug" })).toBeVisible();
    });

    test.describe("and submits a bug report", () => {
      let requestBody: Record<string, unknown>;

      test.beforeAll(async () => {
        await page.getByRole("radio", { name: "Bug" }).click();
        await page.getByLabel("Message").fill("The export button does nothing on iOS Safari");
        const [request] = await Promise.all([
          page.waitForRequest("**/api/feedback"),
          page.getByRole("button", { name: /^send$/i }).click(),
        ]);
        requestBody = request.postDataJSON();
      });

      test("sends the type, message and context to the API", () => {
        expect(requestBody.type).toBe("BUG");
        expect(requestBody.message).toContain("export button");
        expect(requestBody).toHaveProperty("appVersion");
        expect(requestBody).toHaveProperty("pageUrl");
      });

      test("shows a success toast and closes the dialog", async () => {
        await expect(page.getByText("Thanks! Your feedback was sent.")).toBeVisible();
        await expect(dialog.self).toBeHidden();
      });
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
