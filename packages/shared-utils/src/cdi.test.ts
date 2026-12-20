import { describe, it, expect } from "vitest";
import { CDI_ANNUAL_RATE, getMonthlyRate, calculateCdiYield } from "./cdi";

describe("getMonthlyRate", () => {
  it("returns monthly equivalent of default CDI annual rate", () => {
    const monthly = getMonthlyRate();

    expect(monthly).toBeGreaterThan(0);
    expect(monthly).toBeLessThan(CDI_ANNUAL_RATE);
    expect(monthly).toBeCloseTo(Math.pow(1 + CDI_ANNUAL_RATE, 1 / 12) - 1, 10);
  });

  it("returns monthly equivalent of custom annual rate", () => {
    const monthly = getMonthlyRate(0.12);

    expect(monthly).toBeCloseTo(Math.pow(1.12, 1 / 12) - 1, 10);
  });

  it("returns 0 for 0% annual rate", () => {
    const monthly = getMonthlyRate(0);

    expect(monthly).toBe(0);
  });

  it("returns correct rate for 100% annual rate", () => {
    const monthly = getMonthlyRate(1);

    expect(monthly).toBeCloseTo(Math.pow(2, 1 / 12) - 1, 10);
  });
});

describe("calculateCdiYield", () => {
  it("calculates 12-month yield at 100% CDI with default rate", () => {
    const result = calculateCdiYield(10000);

    expect(result.total).toBeGreaterThan(10000);
    expect(result.yield).toBeGreaterThan(0);
    expect(result.effectiveRate).toBeGreaterThan(0);
    expect(result.total).toBeCloseTo(10000 * Math.pow(1 + getMonthlyRate(), 12), 1);
  });

  it("returns principal unchanged for 0 months", () => {
    const result = calculateCdiYield(10000, 0);

    expect(result.total).toBe(10000);
    expect(result.yield).toBe(0);
    expect(result.effectiveRate).toBe(0);
  });

  it("calculates yield for custom number of months", () => {
    const result = calculateCdiYield(5000, 6);

    const monthlyRate = getMonthlyRate();
    const expectedTotal = 5000 * Math.pow(1 + monthlyRate, 6);
    expect(result.total).toBeCloseTo(expectedTotal, 1);
  });

  it("applies CDI percentage correctly", () => {
    const full = calculateCdiYield(10000, 12, 1.0);
    const half = calculateCdiYield(10000, 12, 0.5);

    expect(half.yield).toBeLessThan(full.yield);
    expect(half.yield).toBeGreaterThan(0);
  });

  it("returns zero yield for zero principal", () => {
    const result = calculateCdiYield(0);

    expect(result.total).toBe(0);
    expect(result.yield).toBe(0);
    expect(result.effectiveRate).toBe(0);
  });

  it("rounds total to 2 decimal places", () => {
    const result = calculateCdiYield(1234.56);
    const decimalPart = result.total.toString().split(".")[1] || "";

    expect(decimalPart.length).toBeLessThanOrEqual(2);
  });

  it("rounds yield to 2 decimal places", () => {
    const result = calculateCdiYield(1234.56);
    const decimalPart = result.yield.toString().split(".")[1] || "";

    expect(decimalPart.length).toBeLessThanOrEqual(2);
  });

  it("rounds effective rate to 4 decimal places", () => {
    const result = calculateCdiYield(1234.56);
    const decimalPart = result.effectiveRate.toString().split(".")[1] || "";

    expect(decimalPart.length).toBeLessThanOrEqual(4);
  });

  it("uses custom annual rate", () => {
    const defaultResult = calculateCdiYield(10000);
    const customResult = calculateCdiYield(10000, 12, 1.0, 0.1);

    expect(customResult.yield).not.toEqual(defaultResult.yield);
    expect(customResult.yield).toBeGreaterThan(0);
  });

  it("total equals principal plus yield", () => {
    const result = calculateCdiYield(7500, 24, 0.8);

    expect(result.total).toBeCloseTo(7500 + result.yield, 1);
  });
});
