import { test, expect, Page, BrowserContext, Route } from "@playwright/test";
import type { GoogleDriveStatus } from "@arcula/shared-types";
import { ApiMock, Dialog } from "../fixtures";
import { AUTH_STATE_PATH } from "../global-setup";

test.describe.configure({ mode: "serial" });

let page: Page;
let context: BrowserContext;

test.describe("Settings - Google Drive sync", () => {
  let apiMock: ApiMock;
  let dialog: Dialog;

  const disconnected: GoogleDriveStatus = {
    available: true,
    connected: false,
    googleEmail: null,
    autoSync: true,
    status: null,
    lastSyncedAt: null,
    lastError: null,
    folderUrl: null,
    syncedMonths: 0,
  };
  const connected: GoogleDriveStatus = {
    ...disconnected,
    connected: true,
    googleEmail: "sam@gmail.com",
    status: "ACTIVE",
    lastSyncedAt: "2026-10-29T15:04:00.000Z",
    folderUrl: "https://drive.google.com/drive/folders/folder-1",
    syncedMonths: 2,
  };

  let status: GoogleDriveStatus = disconnected;
  const requests: { method: string; path: string; body: unknown }[] = [];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: "block", storageState: AUTH_STATE_PATH });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    dialog = new Dialog(page);

    await apiMock.mockProfile({
      id: "00000000-0000-0000-0000-000000000001",
      displayName: "Test User",
      currency: "BRL",
      onboardedAt: "2026-01-01T00:00:00.000Z",
      createdAt: "2026-01-01",
      updatedAt: "2026-01-01",
    });

    // Stateful: connect, settings and disconnect change what the status GET serves next.
    await page.route("**/api/google-drive**", (route: Route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();
      requests.push({ method, path: pathname, body: request.postDataJSON() });
      const reply = (body: unknown, httpStatus = 200) =>
        route.fulfill({
          status: httpStatus,
          contentType: "application/json",
          body: JSON.stringify(body),
        });

      if (pathname.endsWith("/google-drive/auth-url")) {
        // Stands in for Google's consent screen, which redirects to the callback.
        return reply({ url: "/settings/google-drive/callback?code=code-1&state=state-1" });
      }
      if (pathname.endsWith("/google-drive/connect")) {
        status = connected;
        return reply(status);
      }
      if (pathname.endsWith("/google-drive/sync")) return reply({ synced: 2, remaining: 0 });
      if (method === "PATCH") {
        status = { ...status, ...(request.postDataJSON() as Partial<GoogleDriveStatus>) };
        return reply(status);
      }
      if (method === "DELETE") {
        status = disconnected;
        return route.fulfill({ status: 204, body: "" });
      }
      return reply(status);
    });

    await page.goto("/settings");
    await page
      .getByRole("heading", { name: "Google Drive", exact: true })
      .first()
      .waitFor({ state: "visible" });
  });

  test.afterAll(async () => {
    await context.close();
  });

  test.describe("when the user has not connected", () => {
    test("explains the sync and offers to connect", async () => {
      await expect(page.getByText(/one spreadsheet for each month/i)).toBeVisible();
      await expect(page.getByRole("button", { name: "Connect Google Drive" })).toBeVisible();
    });
  });

  test.describe("when the user connects and Google sends them back", () => {
    test.beforeAll(async () => {
      await page.getByRole("button", { name: "Connect Google Drive" }).click();
      await page.waitForURL(/\/settings#google-drive$/, { timeout: 30000 });
    });

    test("sends the code and state from the redirect to the API", async () => {
      const connect = requests.find((r) => r.path.endsWith("/google-drive/connect"));
      expect(connect?.body).toEqual({ code: "code-1", state: "state-1" });
    });

    test("runs the first sync once connected", async () => {
      expect(requests.filter((r) => r.path.endsWith("/google-drive/sync"))).toHaveLength(1);
    });

    test("shows the connected account with its folder", async () => {
      await expect(page.getByText("Connected as sam@gmail.com")).toBeVisible();
      await expect(page.getByText(/2 months in Drive/)).toBeVisible();
      await expect(page.getByRole("link", { name: /open folder/i })).toHaveAttribute(
        "href",
        "https://drive.google.com/drive/folders/folder-1",
      );
    });
  });

  test.describe("when the user presses Sync now", () => {
    test.beforeAll(async () => {
      await page.getByRole("button", { name: "Sync now" }).click();
    });

    test("reports the months it wrote", async () => {
      await expect(page.getByText("2 months synced")).toBeVisible();
    });
  });

  test.describe("when the user turns automatic sync off", () => {
    test.beforeAll(async () => {
      await page.getByRole("switch", { name: "Automatic sync" }).click();
    });

    test("saves the setting", async () => {
      await expect(page.getByText("Automatic sync is off")).toBeVisible();
      expect(requests.find((r) => r.method === "PATCH")?.body).toEqual({ autoSync: false });
      await expect(page.getByRole("switch", { name: "Automatic sync" })).not.toBeChecked();
    });
  });

  test.describe("when the user disconnects", () => {
    test.beforeAll(async () => {
      await page.getByRole("button", { name: "Disconnect", exact: true }).click();
      await dialog.waitForOpen();
      await dialog.self.getByRole("button", { name: "Disconnect", exact: true }).click();
    });

    test("closes the dialog and offers to connect again", async () => {
      await expect(dialog.self).not.toBeVisible();
      await expect(page.getByText("Google Drive disconnected")).toBeVisible();
      await expect(page.getByRole("button", { name: "Connect Google Drive" })).toBeVisible();
    });
  });

  test.describe("when the user cancels on Google’s permission screen", () => {
    test.beforeAll(async () => {
      await page.goto("/settings/google-drive/callback?error=access_denied");
    });

    test("explains that nothing was connected and links back to Settings", async () => {
      await expect(page.getByText("Could not connect Google Drive")).toBeVisible();
      await expect(page.getByText(/nothing was connected/i)).toBeVisible();
      await expect(page.getByRole("link", { name: "Back to settings" })).toHaveAttribute(
        "href",
        "/settings#google-drive",
      );
    });
  });
});
