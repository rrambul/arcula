import { test, expect, Page, BrowserContext } from "@playwright/test";
import { ApiMock } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("AI Chat Assistant", () => {
  let apiMock: ApiMock;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    await apiMock.mockCategories([]);
    await apiMock.mock("**/api/chat**", { answer: "You spent R$1.234 on groceries last month." });
    // The broad mock above also catches the chat's list endpoints; these run
    // first (registered last) so the history, memories and proposals load as lists.
    await apiMock.mock("**/api/chat/threads**", []);
    await apiMock.mock("**/api/chat/memories**", []);
    await apiMock.mock("**/api/chat/actions**", []);
    await page.goto("/chat");
    await page
      .getByRole("heading", { name: /assistant/i })
      .first()
      .waitFor({ state: "visible" });
  });

  test("shows the empty state with suggestions", async () => {
    await expect(page.getByText(/your finance assistant/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /biggest expenses this year/i })).toBeVisible();
  });

  test("sends a question and shows the assistant answer", async () => {
    await page.getByLabel(/ask about your finances/i).fill("How much on groceries?");
    await page.getByRole("button", { name: /send/i }).click();
    await expect(page.getByText("How much on groceries?")).toBeVisible();
    await expect(page.getByText("You spent R$1.234 on groceries last month.")).toBeVisible();
  });

  test("a suggestion chip sends its question at once", async () => {
    await page.reload();
    await page.getByRole("button", { name: /biggest expenses this year/i }).click();
    await expect(page.getByText("What are my biggest expenses this year?")).toBeVisible();
    await expect(page.getByText("You spent R$1.234 on groceries last month.")).toBeVisible();
    // Sent, not just filled: the composer stays empty.
    await expect(page.getByLabel(/ask about your finances/i)).toHaveValue("");
  });

  test.afterAll(async () => {
    await context.close();
  });
});
