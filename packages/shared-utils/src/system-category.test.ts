import { describe, it, expect } from "vitest";
import { isSystemCategory, systemCategoryKind } from "./system-category";

describe("systemCategoryKind", () => {
  it("finds a system category by any of its localized names, case insensitive", () => {
    expect(systemCategoryKind({ name: "Investimentos", type: "EXPENSE" })).toBe("INVESTMENTS");
    expect(systemCategoryKind({ name: "investments", type: "EXPENSE" })).toBe("INVESTMENTS");
    expect(systemCategoryKind({ name: " Cofrinhos ", type: "EXPENSE" })).toBe("FUND_DEPOSITS");
    expect(systemCategoryKind({ name: "Withdrawals", type: "RECEIVABLE" })).toBe(
      "INVESTMENT_WITHDRAWALS",
    );
  });

  it("needs the matching type too", () => {
    expect(systemCategoryKind({ name: "Investimentos", type: "RECEIVABLE" })).toBeNull();
    expect(systemCategoryKind({ name: "Resgates", type: "EXPENSE" })).toBeNull();
  });

  it("is null for a category the user made", () => {
    expect(systemCategoryKind({ name: "Moradia", type: "EXPENSE" })).toBeNull();
    expect(isSystemCategory({ name: "Moradia", type: "EXPENSE" })).toBe(false);
    expect(isSystemCategory({ name: "Goals", type: "EXPENSE" })).toBe(true);
  });
});
