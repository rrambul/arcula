import { Page, Locator } from "@playwright/test";

export class Form {
  constructor(private readonly page: Page) {}

  textInputFor(label: string): Locator {
    return this.page.getByLabel(label);
  }

  selectFor(label: string): Locator {
    return this.page.getByLabel(label);
  }

  dateInputFor(label: string): Locator {
    return this.page.getByLabel(label);
  }

  errorMessage(label: string) {
    return {
      // Field errors are linked to their input through aria-describedby
      // (FieldError renders <p id="<field>-error">), not by DOM position.
      // For a plain text assertion, `expect(input).toHaveAccessibleDescription()` also works.
      forTextField: async (): Promise<Locator> => {
        const input = this.page.getByLabel(label);
        const describedBy = await input.getAttribute("aria-describedby");
        if (!describedBy) throw new Error(`"${label}" has no aria-describedby: no error is shown`);
        return this.page.locator(`[id="${describedBy}"]`);
      },
    };
  }

  async submitButton(): Promise<Locator> {
    return this.page.getByRole("button", { name: /create|save|submit/i });
  }
}
