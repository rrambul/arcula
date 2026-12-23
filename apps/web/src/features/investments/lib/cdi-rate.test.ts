import { describe, it, expect } from "vitest";
import { usesBuiltInCdiRate } from "./cdi-rate";

describe("usesBuiltInCdiRate", () => {
  it("is true for the API's built-in rate", () => {
    expect(usesBuiltInCdiRate({ rateDate: "fallback" })).toBe(true);
  });

  it("is false for a rate the Banco Central published", () => {
    expect(usesBuiltInCdiRate({ rateDate: "01/06/2026" })).toBe(false);
  });
});
