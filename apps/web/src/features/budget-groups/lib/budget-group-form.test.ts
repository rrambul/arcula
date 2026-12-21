import { describe, it, expect } from "vitest";
import { BudgetGroupSource } from "@arcula/shared-types";
import type { CreateBudgetGroupInput } from "@arcula/shared-validators";
import { makeBudgetGroup } from "@/test-utils";
import {
  EMPTY_BUDGET_GROUP_FORM,
  budgetGroupFormValues,
  budgetGroupSubmitData,
  emptyAsNull,
  initialTargetMode,
  optionalMoney,
} from "./budget-group-form";

describe("emptyAsNull", () => {
  it("reads an empty field as null and anything else as a number", () => {
    expect(emptyAsNull("")).toBeNull();
    expect(emptyAsNull(null)).toBeNull();
    expect(emptyAsNull(undefined)).toBeNull();
    expect(emptyAsNull("12.5")).toBe(12.5);
    expect(emptyAsNull("0")).toBe(0);
  });
});

describe("optionalMoney", () => {
  it("reads an empty field as null and anything else as money in the locale", () => {
    expect(optionalMoney("", "pt-BR")).toBeNull();
    expect(optionalMoney(undefined, "pt-BR")).toBeNull();
    expect(optionalMoney("1.500,50", "pt-BR")).toBe(1500.5);
    expect(optionalMoney("1,500.50", "en")).toBe(1500.5);
  });
});

describe("budgetGroupFormValues", () => {
  it("starts empty without a budget, with no monthly target", () => {
    expect(budgetGroupFormValues(undefined)).toBe(EMPTY_BUDGET_GROUP_FORM);
    expect(EMPTY_BUDGET_GROUP_FORM).not.toHaveProperty("monthlyTarget");
    expect(EMPTY_BUDGET_GROUP_FORM.sourceType).toBe(BudgetGroupSource.CATEGORIES);
  });

  it("maps the budget being edited", () => {
    const group = makeBudgetGroup({
      name: "Invest",
      monthlyTarget: 800,
      sourceType: BudgetGroupSource.INVESTMENTS,
      incomePct: 20,
      stretchTarget: 1200,
    });
    expect(budgetGroupFormValues(group)).toMatchObject({
      name: "Invest",
      monthlyTarget: 800,
      sourceType: BudgetGroupSource.INVESTMENTS,
      incomePct: 20,
      stretchTarget: 1200,
    });
  });
});

describe("initialTargetMode", () => {
  it("opens in share-of-income mode only for a budget with a share", () => {
    expect(initialTargetMode(undefined)).toBe("fixed");
    expect(initialTargetMode(makeBudgetGroup({ incomePct: null }))).toBe("fixed");
    expect(initialTargetMode(makeBudgetGroup({ incomePct: 0 }))).toBe("income");
  });
});

describe("budgetGroupSubmitData", () => {
  const raw = {
    name: "Invest",
    color: "#6366f1",
    icon: null,
    monthlyTarget: 800,
    sourceType: BudgetGroupSource.INVESTMENTS,
    incomePct: 20,
    stretchTarget: 1200,
  } as CreateBudgetGroupInput;

  it("keeps the share and the stretch on an INVESTMENTS budget in share mode", () => {
    expect(budgetGroupSubmitData(raw, { shareOfIncome: true, isInvestments: true })).toMatchObject({
      incomePct: 20,
      stretchTarget: 1200,
    });
  });

  it("drops the share in fixed mode", () => {
    expect(budgetGroupSubmitData(raw, { shareOfIncome: false, isInvestments: true })).toMatchObject(
      { incomePct: null, stretchTarget: 1200 },
    );
  });

  it("drops both on any other budget", () => {
    expect(
      budgetGroupSubmitData(raw, { shareOfIncome: false, isInvestments: false }),
    ).toMatchObject({ incomePct: null, stretchTarget: null, monthlyTarget: 800 });
  });
});
