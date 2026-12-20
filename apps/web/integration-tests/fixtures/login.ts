import { Page } from "@playwright/test";

const DASHBOARD_URL = /\/$|\/dashboard/;

export class Login {
  constructor(private readonly page: Page) {}

  async withCredentials(email: string, password: string) {
    await this.page.goto("/login");

    await this.page.getByLabel("Email").fill(email);
    await this.page.getByLabel("Password", { exact: true }).fill(password);

    await this.page.getByRole("button", { name: /sign in/i }).click();

    await this.page.waitForURL(DASHBOARD_URL);
  }

  async ensureAuthenticated() {
    await this.page.goto("/");
    await this.page.waitForURL(DASHBOARD_URL);
  }

  async logout() {
    // Logout sits folded behind the sidebar's account row.
    await this.page
      .getByRole("button", { name: "Account & settings", exact: true })
      .first()
      .click();
    await this.page.getByRole("button", { name: "Logout", exact: true }).first().click();
    await this.page.waitForURL(/\/login/);
  }
}
