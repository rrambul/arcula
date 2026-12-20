import { Page, Locator, expect } from "@playwright/test";

export class ListPagePO {
  constructor(
    private readonly page: Page,
    private readonly headingName: RegExp,
  ) {}

  get heading(): Locator {
    return this.page.getByRole("heading", { name: this.headingName });
  }

  get addButton(): Locator {
    return this.page.getByRole("button", { name: /add|new|create/i }).first();
  }

  async goto(path: string) {
    await this.page.goto(path);
    await this.heading.waitFor({ state: "visible" });
  }

  async expectHeadingVisible() {
    await expect(this.heading).toBeVisible();
  }

  async expectAddButtonVisible() {
    await expect(this.addButton).toBeVisible();
  }

  async expectItemVisible(text: string) {
    await expect(this.page.getByText(text)).toBeVisible();
  }

  async expectItemsVisible(...texts: string[]) {
    for (const text of texts) {
      await expect(this.page.getByText(text)).toBeVisible();
    }
  }

  async expectEmptyState(text: string | RegExp) {
    await expect(this.page.getByText(text)).toBeVisible();
  }

  editButton(index = 0): Locator {
    return this.page.getByRole("button", { name: /edit/i }).nth(index);
  }

  deleteButton(index = 0): Locator {
    return this.page.getByRole("button", { name: /delete/i }).nth(index);
  }
}
