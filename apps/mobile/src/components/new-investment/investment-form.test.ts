import { describe, expect, it } from "vitest";
import { BenchmarkType, InvestmentType, Liquidity } from "@arcula/shared-types";

import { makeInvestment } from "../../test-utils";
import {
  buildInvestmentMetadata,
  buildInvestmentUpdate,
  buildNewInvestment,
  canSaveInvestment,
  investmentDatesValid,
  initialInvestmentForm,
  type InvestmentFormState,
} from "./investment-form";

const NOW = new Date("2026-06-10T12:00:00.000Z");

function form(overrides: Partial<InvestmentFormState> = {}): InvestmentFormState {
  return { ...initialInvestmentForm(), name: "Tesouro Selic", amount: "1000", ...overrides };
}

describe("initialInvestmentForm", () => {
  it("starts a new investment as an active treasury position with no metadata", () => {
    expect(initialInvestmentForm()).toEqual({
      name: "",
      type: InvestmentType.TREASURY,
      amount: "",
      targetValue: "",
      planned: false,
      institution: "",
      liquidity: null,
      maturityDate: "",
      quantity: "",
      unitPrice: "",
      benchmarkType: null,
      benchmarkValue: "",
      notes: "",
    });
  });

  it("prefills every field from an existing investment", () => {
    const existing = makeInvestment({
      name: "CDB",
      type: InvestmentType.FIXED_INCOME,
      amount: 2000,
      targetValue: 10000,
      isPlanned: true,
      institution: "Nubank",
      liquidity: Liquidity.DAILY,
      maturityDate: new Date("2029-01-01"),
      quantity: 2.5,
      unitPrice: 800,
      benchmarkType: BenchmarkType.CDI,
      benchmarkValue: 110,
      notes: "Reserve",
    });
    expect(initialInvestmentForm(existing)).toEqual({
      name: "CDB",
      type: InvestmentType.FIXED_INCOME,
      amount: "2000",
      targetValue: "10000",
      planned: true,
      institution: "Nubank",
      liquidity: Liquidity.DAILY,
      maturityDate: "2029-01-01",
      quantity: "2.5",
      unitPrice: "800",
      benchmarkType: BenchmarkType.CDI,
      benchmarkValue: "110",
      notes: "Reserve",
    });
  });
});

describe("canSaveInvestment", () => {
  it("allows a named investment with a positive amount", () => {
    expect(canSaveInvestment(form(), false)).toBe(true);
  });

  it("blocks a blank name, a zero amount or a request in flight", () => {
    expect(canSaveInvestment(form({ name: " " }), false)).toBe(false);
    expect(canSaveInvestment(form({ amount: "0" }), false)).toBe(false);
    expect(canSaveInvestment(form(), true)).toBe(false);
  });
});

describe("buildInvestmentMetadata", () => {
  it("leaves every blank field out of a new investment", () => {
    expect(buildInvestmentMetadata(form(), false)).toEqual({});
  });

  it("sends an erased target as null when editing", () => {
    expect(buildInvestmentMetadata(form({ targetValue: "" }), true)).toEqual({ targetValue: null });
    expect(buildInvestmentMetadata(form({ targetValue: "0" }), true)).toEqual({
      targetValue: null,
    });
  });

  it("reads every filled field", () => {
    expect(
      buildInvestmentMetadata(
        form({
          targetValue: "100000",
          institution: " Nubank ",
          liquidity: Liquidity.AT_MATURITY,
          maturityDate: "2029-01-01",
          quantity: "2,5",
          unitPrice: "100.10",
          benchmarkType: BenchmarkType.IPCA,
          benchmarkValue: "6,5",
          notes: " Long run ",
        }),
        false,
      ),
    ).toEqual({
      targetValue: 100000,
      institution: "Nubank",
      liquidity: Liquidity.AT_MATURITY,
      maturityDate: "2029-01-01T00:00:00.000Z",
      quantity: 2.5,
      unitPrice: 100.1,
      benchmarkType: BenchmarkType.IPCA,
      benchmarkValue: 6.5,
      notes: "Long run",
    });
  });

  it("leaves malformed numbers out", () => {
    expect(
      buildInvestmentMetadata(
        form({ targetValue: "abc", quantity: "x", unitPrice: "y", benchmarkValue: "z" }),
        false,
      ),
    ).toEqual({});
  });

  it("throws on a malformed maturity date", () => {
    expect(() => buildInvestmentMetadata(form({ maturityDate: "2029-13-45" }), false)).toThrow(
      RangeError,
    );
  });
});

describe("buildInvestmentUpdate", () => {
  it("builds the update payload with the metadata of an edit", () => {
    expect(
      buildInvestmentUpdate(form({ name: " CDB ", amount: "1500,50", planned: true })),
    ).toEqual({
      name: "CDB",
      type: InvestmentType.TREASURY,
      amount: 1500.5,
      isPlanned: true,
      targetValue: null,
    });
  });
});

describe("buildNewInvestment", () => {
  it("builds the create payload dated now", () => {
    expect(buildNewInvestment(form({ institution: "XP" }), NOW)).toEqual({
      name: "Tesouro Selic",
      type: InvestmentType.TREASURY,
      amount: 1000,
      isPlanned: false,
      date: "2026-06-10T12:00:00.000Z",
      institution: "XP",
    });
  });

  it("dates the investment now by default", () => {
    expect(buildNewInvestment(form()).date).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});

describe("investmentDatesValid", () => {
  it("accepts no maturity date or a valid one", () => {
    expect(investmentDatesValid(form({ maturityDate: "" }))).toBe(true);
    expect(investmentDatesValid(form({ maturityDate: "2029-01-01" }))).toBe(true);
  });

  it("rejects a malformed or impossible maturity date", () => {
    expect(investmentDatesValid(form({ maturityDate: "2029-13-45" }))).toBe(false);
    expect(investmentDatesValid(form({ maturityDate: "2029-02-30" }))).toBe(false);
  });
});
