import { describe, expect, it } from "vitest";
import { BudgetGroupSource, CategoryType } from "@arcula/shared-types";

import { COLOR_PALETTE } from "@/components/ui";
import { makeBudgetGroup, makeCategory, makeFund, makeInvestment } from "../../test-utils";
import {
  budgetAssignEmptyText,
  budgetAssignOptions,
  budgetFormModes,
  buildBudgetPayload,
  canSaveBudget,
  initialBudgetForm,
  type BudgetFormState,
} from "./budget-form";

function form(overrides: Partial<BudgetFormState> = {}): BudgetFormState {
  return { ...initialBudgetForm(), name: "Essentials", target: "1000", ...overrides };
}

function investmentsForm(overrides: Partial<BudgetFormState> = {}): BudgetFormState {
  return form({ sourceType: BudgetGroupSource.INVESTMENTS, ...overrides });
}

describe("initialBudgetForm", () => {
  it("starts a new budget as a fixed categories budget", () => {
    expect(initialBudgetForm()).toEqual({
      name: "",
      target: "",
      targetMode: "fixed",
      incomePct: "",
      stretch: "",
      color: COLOR_PALETTE[0],
      icon: "",
      sourceType: BudgetGroupSource.CATEGORIES,
      assigned: [],
    });
  });

  it("prefills every field from an existing budget", () => {
    const existing = makeBudgetGroup({
      name: "Invest",
      monthlyTarget: 500,
      incomePct: 20,
      stretchTarget: 300,
      color: "#6366f1",
      icon: "📈",
      sourceType: BudgetGroupSource.INVESTMENTS,
      investmentIds: ["inv-1"],
    });
    expect(initialBudgetForm(existing)).toEqual({
      name: "Invest",
      target: "500",
      targetMode: "share",
      incomePct: "20",
      stretch: "300",
      color: "#6366f1",
      icon: "📈",
      sourceType: BudgetGroupSource.INVESTMENTS,
      assigned: ["inv-1"],
    });
  });

  it("falls back to the first palette color and no icon when they are null", () => {
    expect(initialBudgetForm(makeBudgetGroup({ color: null, icon: null }))).toMatchObject({
      color: COLOR_PALETTE[0],
      icon: "",
    });
  });
});

describe("budgetFormModes", () => {
  it("has share mode only on an investments budget set to share", () => {
    expect(budgetFormModes(form({ targetMode: "share" }))).toEqual({
      isInvestments: false,
      shareMode: false,
    });
    expect(budgetFormModes(investmentsForm())).toEqual({ isInvestments: true, shareMode: false });
    expect(budgetFormModes(investmentsForm({ targetMode: "share" }))).toEqual({
      isInvestments: true,
      shareMode: true,
    });
  });
});

describe("canSaveBudget", () => {
  it("allows a named budget with a positive target", () => {
    expect(canSaveBudget(form(), false)).toBe(true);
  });

  it("blocks a blank name, a zero target or a request in flight", () => {
    expect(canSaveBudget(form({ name: " " }), false)).toBe(false);
    expect(canSaveBudget(form({ target: "0" }), false)).toBe(false);
    expect(canSaveBudget(form(), true)).toBe(false);
  });

  it("needs a share of 0–100 in share mode", () => {
    const share = (incomePct: string) => investmentsForm({ targetMode: "share", incomePct });
    expect(canSaveBudget(share("20"), false)).toBe(true);
    expect(canSaveBudget(share("100"), false)).toBe(true);
    expect(canSaveBudget(share("0"), false)).toBe(false);
    expect(canSaveBudget(share("101"), false)).toBe(false);
  });

  it("needs a positive stretch goal, or none, on an investments budget", () => {
    expect(canSaveBudget(investmentsForm({ stretch: "" }), false)).toBe(true);
    expect(canSaveBudget(investmentsForm({ stretch: "200" }), false)).toBe(true);
    expect(canSaveBudget(investmentsForm({ stretch: "0" }), false)).toBe(false);
  });

  it("ignores the share and stretch fields on other budgets", () => {
    expect(canSaveBudget(form({ targetMode: "share", incomePct: "0", stretch: "0" }), false)).toBe(
      true,
    );
  });
});

describe("buildBudgetPayload", () => {
  it("builds a categories budget without share or stretch", () => {
    expect(
      buildBudgetPayload(
        form({
          name: " Essentials ",
          target: "1000,50",
          icon: " 🛒 ",
          color: "#10b981",
          targetMode: "share",
          incomePct: "20",
          stretch: "300",
        }),
      ),
    ).toEqual({
      name: "Essentials",
      monthlyTarget: 1000.5,
      icon: "🛒",
      color: "#10b981",
      sourceType: BudgetGroupSource.CATEGORIES,
      incomePct: null,
      stretchTarget: null,
    });
  });

  it("sends a blank icon as null", () => {
    expect(buildBudgetPayload(form({ icon: " " })).icon).toBeNull();
  });

  it("carries the share and stretch goal on an investments budget", () => {
    expect(
      buildBudgetPayload(
        investmentsForm({ targetMode: "share", incomePct: "20,5", stretch: "300" }),
      ),
    ).toMatchObject({
      sourceType: BudgetGroupSource.INVESTMENTS,
      incomePct: 20.5,
      stretchTarget: 300,
    });
  });

  it("sends no share in fixed mode and no stretch when blank", () => {
    expect(buildBudgetPayload(investmentsForm({ incomePct: "20", stretch: " " }))).toMatchObject({
      incomePct: null,
      stretchTarget: null,
    });
  });
});

describe("budgetAssignOptions", () => {
  const data = {
    categories: [
      makeCategory({ id: "cat-1", name: "Groceries", color: "#f00" }),
      makeCategory({ id: "cat-2", name: "Salary", type: CategoryType.RECEIVABLE }),
    ],
    investments: [makeInvestment({ id: "inv-1", name: "Tesouro" })],
    funds: [
      makeFund({ id: "fund-1", name: "Emergency" }),
      makeFund({ id: "fund-2", name: "Deposit", parentId: "fund-1" }),
    ],
  };

  it("lists expense categories for a categories budget", () => {
    expect(budgetAssignOptions(BudgetGroupSource.CATEGORIES, data)).toEqual([
      { value: "cat-1", label: "Groceries", color: "#f00" },
    ]);
  });

  it("lists investments for an investments budget", () => {
    expect(budgetAssignOptions(BudgetGroupSource.INVESTMENTS, data)).toEqual([
      { value: "inv-1", label: "Tesouro" },
    ]);
  });

  it("lists top-level goals for a goals budget", () => {
    expect(budgetAssignOptions(BudgetGroupSource.FUND_DEPOSITS, data)).toEqual([
      { value: "fund-1", label: "Emergency" },
    ]);
  });

  it("gives no options while the data is loading", () => {
    const empty = { categories: undefined, investments: undefined, funds: undefined };
    expect(budgetAssignOptions(BudgetGroupSource.CATEGORIES, empty)).toEqual([]);
    expect(budgetAssignOptions(BudgetGroupSource.INVESTMENTS, empty)).toEqual([]);
    expect(budgetAssignOptions(BudgetGroupSource.FUND_DEPOSITS, empty)).toEqual([]);
  });
});

describe("budgetAssignEmptyText", () => {
  it("names what is missing for each source type", () => {
    expect(budgetAssignEmptyText(BudgetGroupSource.CATEGORIES)).toBe("No expense categories yet.");
    expect(budgetAssignEmptyText(BudgetGroupSource.INVESTMENTS)).toBe("No investments yet.");
    expect(budgetAssignEmptyText(BudgetGroupSource.FUND_DEPOSITS)).toBe("No goals yet.");
  });
});
