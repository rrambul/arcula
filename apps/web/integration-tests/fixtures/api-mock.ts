import { Page, Route } from "@playwright/test";

type MockResponse = Record<string, unknown> | Array<unknown>;

export class ApiMock {
  constructor(private readonly page: Page) {}

  async mock(pattern: string | RegExp, response: MockResponse) {
    await this.page.route(pattern, (route: Route) => {
      void route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(response),
      });
    });
  }

  async mockTransactions(transactions: Array<Record<string, unknown>>) {
    await this.mock("**/api/transactions**", transactions);
  }

  async mockCategories(categories: Array<Record<string, unknown>>) {
    await this.mock("**/api/categories**", categories);
  }

  async mockCreditCards(cards: Array<Record<string, unknown>>) {
    await this.mock("**/api/credit-cards**", cards);
  }

  async mockInvestments(investments: Array<Record<string, unknown>>) {
    await this.mock("**/api/investments**", investments);
  }

  async mockFunds(funds: Array<Record<string, unknown>>) {
    await this.mock("**/api/funds**", funds);
  }

  async mockWishlist(items: Array<Record<string, unknown>>) {
    await this.mock("**/api/purchase-wishlist**", items);
  }

  async mockBudgetGroups(groups: Array<Record<string, unknown>>) {
    await this.mock("**/api/budget-groups**", groups);
  }

  async mockProfile(profile: Record<string, unknown>) {
    await this.mock("**/api/profile", profile);
  }

  /** `GET /api/summary?month=YYYY-MM` only — not `/api/summary/trend`. */
  async mockMonthlySummary(summary: Record<string, unknown>) {
    await this.mock(/\/api\/summary\?/, summary);
  }
}
