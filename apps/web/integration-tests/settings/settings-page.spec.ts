import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Settings - Page", () => {
  let apiMock: ApiMock;

  const mockProfile = {
    id: "00000000-0000-0000-0000-000000000001",
    displayName: "Test User",
    currency: "BRL",
    onboardedAt: "2026-01-01T00:00:00.000Z",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
  };

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    await apiMock.mockProfile(mockProfile);
  });

  test.describe("when user views the settings page", () => {
    test.beforeAll(async () => {
      await page.goto("/settings");
      await page
        .getByRole("heading", { name: /settings/i })
        .first()
        .waitFor({ state: "visible" });
    });

    test("displays the profile section with current values", async () => {
      await expect(page.getByLabel(/display name/i)).toHaveValue("Test User");
      await expect(page.getByLabel(/currency/i)).toBeVisible();
    });

    test("displays the language section", async () => {
      await expect(page.getByRole("button", { name: /English/i })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(page.getByRole("button", { name: /Português/i })).toBeVisible();
    });

    test("displays the password section", async () => {
      await expect(page.getByLabel(/current password/i)).toBeVisible();
      await expect(page.getByLabel("New password", { exact: true })).toBeVisible();
    });

    test("displays the data export section", async () => {
      await expect(page.getByRole("button", { name: /download my data/i })).toBeVisible();
    });

    test("displays the danger zone", async () => {
      await expect(page.getByRole("button", { name: /delete account/i })).toBeVisible();
    });
  });

  test.describe("when user opens the delete account dialog", () => {
    test.beforeAll(async () => {
      await page.getByRole("button", { name: /delete account/i }).click();
    });

    test("requires typing DELETE to confirm", async () => {
      const confirm = page.getByPlaceholder("DELETE");
      await expect(confirm).toBeVisible();
      // The dialog's confirm button stays disabled until the word is typed
      const dialogDelete = page.getByRole("button", { name: /^delete account$/i }).last();
      await expect(dialogDelete).toBeDisabled();
      await confirm.fill("DELETE");
      await expect(dialogDelete).toBeEnabled();
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
