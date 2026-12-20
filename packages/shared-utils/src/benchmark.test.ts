import { describe, it, expect } from "vitest";
import { accumulateReturn, annualizeReturn, realReturn, percentOfBenchmark } from "./benchmark";

describe("accumulateReturn", () => {
  it("returns 0 for an empty series", () => {
    expect(accumulateReturn([])).toBe(0);
  });

  it("compounds periodic rates given in percent", () => {
    // 1.0005 * 1.0005 - 1 = 0.00100025
    expect(accumulateReturn([0.05, 0.05])).toBeCloseTo(0.00100025, 8);
  });

  it("compounds monthly IPCA into a period return", () => {
    // 1% then 0.5% in a month each: 1.01 * 1.005 - 1 = 0.01505
    expect(accumulateReturn([1, 0.5])).toBeCloseTo(0.01505, 6);
  });

  it("handles a single rate", () => {
    expect(accumulateReturn([14.84])).toBeCloseTo(0.1484, 6);
  });
});

describe("annualizeReturn", () => {
  it("returns 0 for non-positive day counts", () => {
    expect(annualizeReturn(0.05, 0)).toBe(0);
    expect(annualizeReturn(0.05, -10)).toBe(0);
  });

  it("leaves a one-year (365d) return essentially unchanged", () => {
    expect(annualizeReturn(0.12, 365)).toBeCloseTo(0.12, 9);
  });

  it("scales a half-year return up to ~annual", () => {
    // (1.06)^2 - 1 = 0.1236
    expect(annualizeReturn(0.06, 182.5)).toBeCloseTo(0.1236, 4);
  });
});

describe("realReturn", () => {
  it("subtracts inflation multiplicatively", () => {
    // (1.12 / 1.05) - 1 = 0.066667
    expect(realReturn(0.12, 0.05)).toBeCloseTo(0.066667, 5);
  });

  it("is ~0 when nominal equals inflation", () => {
    expect(realReturn(0.08, 0.08)).toBeCloseTo(0, 9);
  });

  it("can be negative when inflation outpaces the nominal return", () => {
    expect(realReturn(0.04, 0.1)).toBeLessThan(0);
  });

  it("guards against inflation of -100% or worse", () => {
    expect(realReturn(0.12, -1)).toBe(0.12);
    expect(realReturn(0.12, -1.5)).toBe(0.12);
  });
});

describe("percentOfBenchmark", () => {
  it("expresses the portfolio return as a fraction of the benchmark", () => {
    expect(percentOfBenchmark(0.165, 0.15)).toBeCloseTo(1.1, 9); // 110% do CDI
  });

  it("returns null when the benchmark return is zero or negative", () => {
    expect(percentOfBenchmark(0.1, 0)).toBeNull();
    expect(percentOfBenchmark(0.1, -0.02)).toBeNull();
  });
});
