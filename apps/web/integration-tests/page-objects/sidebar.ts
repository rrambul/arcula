import { Page, Locator, expect } from "@playwright/test";

export class SidebarPO {
  constructor(private readonly page: Page) {}

  get moreButton(): Locator {
    return this.page.getByLabel("More");
  }

  get closeButton(): Locator {
    return this.page.getByLabel("Close menu");
  }

  /** A link in the sidebar's main navigation (not a link in the page content). */
  navLink(name: string): Locator {
    return this.page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: new RegExp(name, "i") });
  }

  async navigateTo(name: string) {
    const link = this.navLink(name).first();
    const href = await link.getAttribute("href");
    await link.click();
    // The dev server compiles a route on its first hit, which can outlast the
    // default 5s expect timeout; wait for the navigation itself.
    if (href) await this.page.waitForURL((url) => url.pathname === href, { timeout: 30000 });
  }

  async openMobileDrawer() {
    await this.moreButton.click();
    await this.closeButton.waitFor({ state: "visible" });
  }

  async closeMobileDrawer() {
    await this.closeButton.click();
    await this.closeButton.waitFor({ state: "hidden" });
  }

  async expectNavVisible(...labels: string[]) {
    for (const label of labels) {
      await expect(this.navLink(label).first()).toBeVisible();
    }
  }
}
