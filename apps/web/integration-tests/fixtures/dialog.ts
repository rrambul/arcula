import { Page, Locator } from "@playwright/test";

export class Dialog {
  constructor(private readonly page: Page) {}

  get self(): Locator {
    return this.page.getByRole("dialog");
  }

  async close() {
    const closeButton = this.page.getByRole("button", { name: /close/i });
    await closeButton.click();
    await this.self.waitFor({ state: "hidden" });
  }

  async waitForOpen() {
    await this.self.waitFor({ state: "visible" });
  }
}
