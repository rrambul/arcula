import { describe, it, expect } from "vitest";
import { CHART_COLORS } from "./chart-utils";

describe("CHART_COLORS", () => {
  it("has 10 expense colors", () => {
    expect(CHART_COLORS.expense).toHaveLength(10);
  });

  it("has 10 income colors", () => {
    expect(CHART_COLORS.income).toHaveLength(10);
  });

  it("contains valid hex colors", () => {
    const hexPattern = /^#[0-9a-f]{6}$/i;
    for (const color of CHART_COLORS.expense) {
      expect(color).toMatch(hexPattern);
    }
    for (const color of CHART_COLORS.income) {
      expect(color).toMatch(hexPattern);
    }
  });

  it("has different first colors for expense vs income", () => {
    expect(CHART_COLORS.expense[0]).not.toBe(CHART_COLORS.income[0]);
  });
});
