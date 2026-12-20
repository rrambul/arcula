import { describe, expect, it } from "vitest";
import { BenchmarkType } from "@arcula/shared-types";
import {
  formatBenchmark,
  formatMonthName,
  formatPercent,
  formatQuantity,
  formatSignedPercent,
} from "./format";

describe("formatMonthName", () => {
  it("names the month without a year, January included", () => {
    expect(formatMonthName("2026-12", "pt-BR")).toBe("dez");
    expect(formatMonthName("2027-01", "pt-BR")).toBe("jan");
    expect(formatMonthName("2027-01", "en")).toBe("Jan");
  });

  it("returns an unparseable month as given", () => {
    expect(formatMonthName("nope", "en")).toBe("nope");
  });
});

const labels = { prefixed: "Prefixado", prefixedShort: "Pré" };

describe("formatSignedPercent", () => {
  it("uses the locale's decimal separator and a sign", () => {
    expect(formatSignedPercent(0.121, "pt-BR")).toBe("+12,1%");
    expect(formatSignedPercent(0.121, "en")).toBe("+12.1%");
    expect(formatSignedPercent(-0.046, "pt-BR")).toMatch(/^[-−]4,6%$/);
  });

  it("prints zero without a sign", () => {
    expect(formatSignedPercent(0, "pt-BR")).toBe("0%");
  });
});

describe("formatPercent", () => {
  it("prints a share without a sign", () => {
    expect(formatPercent(0.81, "pt-BR")).toBe("81%");
    expect(formatPercent(0.007, "pt-BR")).toBe("0,7%");
  });
});

describe("formatQuantity", () => {
  it("groups thousands and keeps fractional coins", () => {
    expect(formatQuantity(1500, "pt-BR")).toBe("1.500");
    expect(formatQuantity(0.00012345, "en")).toBe("0.00012345");
  });
});

describe("formatBenchmark", () => {
  it("reads each benchmark the way its contract does", () => {
    expect(formatBenchmark(BenchmarkType.CDI, 110, "pt-BR", labels)).toBe("110% CDI");
    expect(formatBenchmark(BenchmarkType.IPCA, 5.5, "pt-BR", labels)).toBe("IPCA + 5,5%");
    expect(formatBenchmark(BenchmarkType.IPCA, 5.5, "en", labels)).toBe("IPCA + 5.5%");
    expect(formatBenchmark(BenchmarkType.PREFIXED, 11, "pt-BR", labels)).toBe("Pré 11%");
    expect(formatBenchmark(BenchmarkType.IBOV, null, "pt-BR", labels)).toBe("Ibovespa");
  });

  it("names the benchmark alone when no rate is set", () => {
    expect(formatBenchmark(BenchmarkType.CDI, null, "pt-BR", labels)).toBe("CDI");
    expect(formatBenchmark(BenchmarkType.PREFIXED, null, "pt-BR", labels)).toBe("Prefixado");
    expect(formatBenchmark(null, 100, "pt-BR", labels)).toBeNull();
  });
});
