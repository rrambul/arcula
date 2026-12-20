import { Page, Locator, expect } from "@playwright/test";
import { MonthSelector } from "../fixtures/month-selector";

export class DashboardPO {
  constructor(private readonly page: Page) {}

  get heading(): Locator {
    return this.page.getByRole("heading", { name: /dashboard/i });
  }

  async goto() {
    await this.page.goto("/");
    await this.heading.waitFor({ state: "visible" });
  }

  async expectSummaryCardsVisible() {
    await expect(this.page.getByText(/total income/i)).toBeVisible();
    await expect(this.page.getByText(/total expenses/i)).toBeVisible();
    await expect(this.page.getByText(/balance/i).first()).toBeVisible();
  }

  monthSelector(): MonthSelector {
    return new MonthSelector(this.page);
  }
}
