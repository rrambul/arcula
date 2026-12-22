import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockEmptyAccount } from "./empty-account";

/**
 * The smoke set CI runs on every push: the pages a person sees first, with no
 * data and AI off, at a desktop and a phone width. Each page must render, have
 * no serious accessibility violation, and never scroll sideways on a phone.
 */

const PAGES = [
  { path: "/", heading: /dashboard|painel/i },
  { path: "/transactions", heading: /transactions|transações/i },
  { path: "/settings", heading: /settings|configurações/i },
];

async function expectNoSeriousViolations(page: Page) {
  // Mid fade-in, text is lighter than it ends up: check the settled page. Looping
  // animations (loading skeletons) never finish, and a replaced one is cancelled.
  await page.waitForLoadState("networkidle");
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    serious.flatMap((v) =>
      v.nodes.map((n) =>
        `${v.id}: ${n.target.join(" ")} | ${n.failureSummary ?? ""}`.replace(/\s+/g, " "),
      ),
    ),
  ).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("smoke", () => {
  test.beforeEach(async ({ page }) => {
    await mockEmptyAccount(page);
  });

  for (const { path, heading } of PAGES) {
    test(`${path} renders, is accessible and fits the screen`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expectNoSeriousViolations(page);
      await expectNoSidewaysScroll(page);
    });
  }

  test("the add transaction shortcut opens the form", async ({ page }) => {
    await page.goto("/transactions?new=1");
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("quick add opens the short form with Create in view", async ({ page }) => {
    await page.goto("/");
    // The rail's button on a desktop, the centre "+" on a phone; never the
    // closed drawer's copy, which is inert.
    await page
      .locator("aside:not([inert]), nav")
      .getByRole("button", { name: "Quick add" })
      .filter({ visible: true })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Amount")).toBeVisible();
    await expect(dialog.getByLabel("Tags")).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Create" })).toBeInViewport();
  });

  test("⌘K opens one search dialog", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByRole("dialog")).toHaveCount(1);
  });

  test("each page names itself in the tab title", async ({ page }) => {
    await page.goto("/transactions");
    await expect(page).toHaveTitle("Transactions · Arcula");
  });

  test("settings say AI is off", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText(/AI features are off/i)).toBeVisible();
  });

  test("the manifest has what browsers need to install the app", async ({ request }) => {
    const manifest = (await (await request.get("/manifest.webmanifest")).json()) as {
      name: string;
      start_url: string;
      display: string;
      icons: { sizes: string }[];
      shortcuts: { url: string }[];
    };
    expect(manifest.name).toBe("Arcula");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.map((i) => i.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
    expect(manifest.shortcuts.map((s) => s.url)).toContain("/transactions?new=1");
  });

  test("the service worker is served, versioned and never cached", async ({ request }) => {
    const response = await request.get("/sw.js");
    expect(response.headers()["content-type"]).toContain("javascript");
    expect(response.headers()["cache-control"]).toBe("no-cache");
    expect(await response.text()).toMatch(/const SHELL = "arcula-shell-/);
  });
});

test.describe("smoke, signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the sign-in page is accessible and fits the screen", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expectNoSeriousViolations(page);
    await expectNoSidewaysScroll(page);
  });
});
