import { Page, Locator } from "@playwright/test";

/**
 * The app-wide month control (components/ui/month-selector.tsx): a "This month"
 * button once you move away from the current month, a "Previous month" button,
 * the month label and a "Next month" button.
 */
export class MonthSelector {
  constructor(private readonly page: Page) {}

  get previousButton(): Locator {
    return this.page.getByRole("button", { name: "Previous month", exact: true }).first();
  }

  get nextButton(): Locator {
    return this.page.getByRole("button", { name: "Next month", exact: true }).first();
  }

  /** The visible month label, e.g. "November 2026" or "Novembro de 2026". */
  get label(): Locator {
    return this.previousButton.locator("xpath=following-sibling::span[1]");
  }

  async goToPrevious() {
    await this.previousButton.click();
  }

  async goToNext() {
    await this.nextButton.click();
  }

  async getCurrentMonth(): Promise<string | null> {
    return await this.label.textContent();
  }
}
