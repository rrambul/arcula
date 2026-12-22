import { describe, it, expect } from "vitest";
import { BenchmarkType, InvestmentType, Liquidity } from "@arcula/shared-types";
import type { Investment } from "@arcula/shared-types";
import { makeInvestment } from "@/test-utils";
import {
  emptyInvestmentForm,
  investmentFormValues,
  nullableNumber,
  nullableString,
  plannedInvestmentDefaults,
  hasPositionDetails,
  suggestedBenchmark,
  benchmarkOnTypeChange,
} from "./investment-form";

const investment = (overrides: Record<string, unknown> = {}) =>
  makeInvestment(overrides) as unknown as Investment;

describe("emptyInvestmentForm", () => {
  it("starts a fixed-income position dated today, with a blank amount and every optional field null", () => {
    const values = emptyInvestmentForm();
    expect(values.amount).toBeNaN();
    expect(values).toMatchObject({
      name: "",
      type: InvestmentType.FIXED_INCOME,
      isPlanned: false,
      notes: null,
      currentValue: null,
      targetValue: null,
      institution: null,
      maturityDate: null,
      liquidity: null,
      quantity: null,
      unitPrice: null,
      benchmarkType: null,
      benchmarkValue: null,
    });
    expect(values.date).toBeInstanceOf(Date);
  });
});

describe("plannedInvestmentDefaults", () => {
  const now = new Date(2026, 11, 15, 22, 30);

  it("dates a planned position today when the month is the current one", () => {
    const values = plannedInvestmentDefaults("2026-12", now);
    expect(values.isPlanned).toBe(true);
    expect(values.date.toISOString().slice(0, 10)).toBe("2026-12-15");
  });

  it("dates it on the 1st of another month", () => {
    const values = plannedInvestmentDefaults("2027-02", now);
    expect(values.date.toISOString().slice(0, 10)).toBe("2027-02-01");
  });
});

describe("hasPositionDetails", () => {
  it("is false for a blank form and true once any detail is set", () => {
    expect(hasPositionDetails(emptyInvestmentForm())).toBe(false);
    expect(hasPositionDetails({ ...emptyInvestmentForm(), institution: "XP" })).toBe(true);
    expect(hasPositionDetails({ ...emptyInvestmentForm(), quantity: 0 })).toBe(true);
  });
});

describe("investmentFormValues", () => {
  it("maps the position onto the form", () => {
    const values = investmentFormValues(
      investment({
        name: "CDB 110%",
        type: InvestmentType.FIXED_INCOME,
        amount: 5000,
        date: "2026-02-10",
        isPlanned: true,
        notes: "Liquidity at maturity",
        currentValue: 5200,
        targetValue: 10000,
        institution: "Nubank",
        maturityDate: "2028-02-10",
        liquidity: Liquidity.AT_MATURITY,
        quantity: 1,
        unitPrice: 5000,
        benchmarkType: BenchmarkType.CDI,
        benchmarkValue: 110,
      }),
    );
    expect(values).toMatchObject({
      name: "CDB 110%",
      type: InvestmentType.FIXED_INCOME,
      amount: 5000,
      isPlanned: true,
      notes: "Liquidity at maturity",
      currentValue: 5200,
      targetValue: 10000,
      institution: "Nubank",
      liquidity: Liquidity.AT_MATURITY,
      quantity: 1,
      unitPrice: 5000,
      benchmarkType: BenchmarkType.CDI,
      benchmarkValue: 110,
    });
    expect(values.date.toISOString().slice(0, 10)).toBe("2026-02-10");
    expect((values.maturityDate as Date).toISOString().slice(0, 10)).toBe("2028-02-10");
  });

  it("turns missing optional fields into null", () => {
    const values = investmentFormValues(
      investment({
        currentValue: undefined,
        targetValue: undefined,
        institution: undefined,
        maturityDate: null,
        liquidity: undefined,
        quantity: undefined,
        unitPrice: undefined,
        benchmarkType: undefined,
        benchmarkValue: undefined,
      }),
    );
    expect(values).toMatchObject({
      currentValue: null,
      targetValue: null,
      institution: null,
      maturityDate: null,
      liquidity: null,
      quantity: null,
      unitPrice: null,
      benchmarkType: null,
      benchmarkValue: null,
    });
  });
});

describe("nullableNumber", () => {
  it("reads a blank input as null", () => {
    expect(nullableNumber("")).toBeNull();
    expect(nullableNumber(null)).toBeNull();
    expect(nullableNumber(undefined)).toBeNull();
  });

  it("parses anything else as a number", () => {
    expect(nullableNumber("12.5")).toBe(12.5);
    expect(nullableNumber(3)).toBe(3);
    expect(nullableNumber("0")).toBe(0);
  });
});

describe("nullableString", () => {
  it("reads a blank input as null", () => {
    expect(nullableString("")).toBeNull();
    expect(nullableString(null)).toBeNull();
    expect(nullableString(undefined)).toBeNull();
  });

  it("keeps a chosen value", () => {
    expect(nullableString("DAILY")).toBe("DAILY");
    expect(nullableString("Nubank")).toBe("Nubank");
  });
});

describe("suggestedBenchmark", () => {
  it("starts Tesouro Direto at 100% of CDI, the way Tesouro Selic pays", () => {
    expect(suggestedBenchmark(InvestmentType.TREASURY)).toEqual({
      benchmarkType: BenchmarkType.CDI,
      benchmarkValue: 100,
    });
  });

  it("suggests nothing for other types, poupança included", () => {
    expect(suggestedBenchmark(InvestmentType.POUPANCA)).toBeNull();
    expect(suggestedBenchmark(InvestmentType.STOCKS)).toBeNull();
    expect(suggestedBenchmark(undefined)).toBeNull();
  });
});

describe("benchmarkOnTypeChange", () => {
  const empty = { benchmarkType: null, benchmarkValue: null };
  const cdi100 = { benchmarkType: BenchmarkType.CDI, benchmarkValue: 100 };

  it("fills an empty benchmark when the type has a suggestion", () => {
    expect(benchmarkOnTypeChange(InvestmentType.TREASURY, empty, null)).toEqual(cdi100);
  });

  it("never overwrites a benchmark the user set", () => {
    const ipca = { benchmarkType: BenchmarkType.IPCA, benchmarkValue: 6 };
    expect(benchmarkOnTypeChange(InvestmentType.TREASURY, ipca, null)).toBeUndefined();
    expect(benchmarkOnTypeChange(InvestmentType.STOCKS, ipca, cdi100)).toBeUndefined();
  });

  it("takes its own suggestion back when the type moves to one without", () => {
    expect(benchmarkOnTypeChange(InvestmentType.STOCKS, cdi100, cdi100)).toEqual(empty);
  });

  it("leaves an empty benchmark alone for a type without a suggestion", () => {
    expect(benchmarkOnTypeChange(InvestmentType.STOCKS, empty, null)).toBeUndefined();
  });
});
