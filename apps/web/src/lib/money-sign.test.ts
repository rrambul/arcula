import { describe, expect, it } from "vitest";
import { formatCurrency } from "@arcula/shared-utils";
import { MINUS_SIGN, moneyOut, signedMoney } from "./money-sign";

describe("signedMoney", () => {
  it("prefixes money in with + and money out with the typographic minus", () => {
    expect(signedMoney(10)).toBe(`+${formatCurrency(10)}`);
    expect(signedMoney(-10)).toBe(`${MINUS_SIGN}${formatCurrency(10)}`);
  });

  it("reads zero, and negative zero, as +", () => {
    expect(signedMoney(0)).toBe(`+${formatCurrency(0)}`);
    expect(signedMoney(-0)).toBe(`+${formatCurrency(0)}`);
  });

  it("uses U+2212, never the hyphen-minus", () => {
    expect(MINUS_SIGN).toBe("\u2212");
    expect(signedMoney(-1)).not.toContain("-");
  });
});

describe("moneyOut", () => {
  it("puts a minus before a spent amount, whatever sign it is stored with", () => {
    expect(moneyOut(250)).toBe(`${MINUS_SIGN}${formatCurrency(250)}`);
    expect(moneyOut(-250)).toBe(`${MINUS_SIGN}${formatCurrency(250)}`);
  });

  it("gives zero no sign", () => {
    expect(moneyOut(0)).toBe(formatCurrency(0));
  });
});
