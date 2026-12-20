import { describe, expect, it } from "vitest";
import { InvestmentType } from "@arcula/shared-types";
import { INVESTMENT_TYPE_LABEL, activeInvestments } from "./investment";
import { makeInvestment } from "../test-utils";

describe("activeInvestments", () => {
  it("excludes planned investments", () => {
    const list = [
      makeInvestment({ name: "A", isPlanned: false }),
      makeInvestment({ name: "B", isPlanned: true }),
      makeInvestment({ name: "C", isPlanned: false }),
    ];
    expect(activeInvestments(list).map((i) => i.name)).toEqual(["A", "C"]);
  });
});

describe("INVESTMENT_TYPE_LABEL", () => {
  it("maps every investment type to a label", () => {
    for (const type of Object.values(InvestmentType)) {
      expect(INVESTMENT_TYPE_LABEL[type]).toBeTruthy();
    }
  });
});
