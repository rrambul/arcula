import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

const newUserProfile = {
  id: "00000000-0000-0000-0000-000000000001",
  displayName: "New User",
  currency: "BRL",
  onboardedAt: null,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};

const onboardedProfile = { ...newUserProfile, onboardedAt: "2026-06-10T00:00:00.000Z" };

async function mockBaseData(apiMock: ApiMock) {
  await apiMock.mockCategories([]);
  await apiMock.mockTransactions([]);
  await apiMock.mock("**/api/summary**", {});
}

test.describe("Onboarding", () => {
  let page: Page;
  let context: BrowserContext;
  let apiMock: ApiMock;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    await apiMock.mockProfile(newUserProfile);
    await mockBaseData(apiMock);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test("redirects a first-run user to the onboarding wizard", async () => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/onboarding/);
    // A heading, not plain text: Next's route announcer repeats the page title.
    await expect(page.getByRole("heading", { name: "Welcome to Arcula" })).toBeVisible();
  });

  test("completes the wizard and lands on the dashboard", async () => {
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByText("Start with some categories")).toBeVisible();
    await page.getByRole("button", { name: "Use the suggested ones" }).click();

    await expect(page.getByText("You're all set")).toBeVisible();
    // Finishing marks the profile onboarded, so the gate lets the user through.
    await apiMock.mockProfile(onboardedProfile);
    await page.getByRole("button", { name: "Go to dashboard" }).click();

    await expect(page).not.toHaveURL(/\/onboarding/);
    await expect(page.getByText("Welcome to Arcula")).toBeHidden();
  });
});

test.describe("Onboarding - already onboarded", () => {
  test("does not redirect users who already finished onboarding", async ({ browser }) => {
    const context = await browser.newContext({
      serviceWorkers: "block",
      storageState: AUTH_STATE_PATH,
    });
    const page = await context.newPage();
    const apiMock = new ApiMock(page);
    await apiMock.mockProfile(onboardedProfile);
    await mockBaseData(apiMock);

    await page.goto("/");
    await expect(page).not.toHaveURL(/\/onboarding/);

    await context.close();
  });
});
