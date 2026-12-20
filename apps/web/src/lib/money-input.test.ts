import { describe, it, expect } from "vitest";
import { currencySymbol, formatMoneyInput, parseMoneyInput } from "./money-input";

describe("parseMoneyInput", () => {
  it.each([
    ["2500", 2500],
    ["2.500", 2500],
    ["2.500,50", 2500.5],
    ["2500,5", 2500.5],
    ["R$ 2.840,00", 2840],
    ["1.234.567", 1234567],
    ["2500.5", 2500.5],
    ["2500.50", 2500.5],
    ["1,234.56", 1234.56],
    ["0,99", 0.99],
  ])("reads %s as %d", (input, expected) => {
    expect(parseMoneyInput(input)).toBe(expected);
  });

  it.each([[""], ["  "], ["abc"], ["1,2,3"], [null], [undefined]])("gives NaN for %s", (input) => {
    expect(parseMoneyInput(input)).toBeNaN();
  });

  it("passes a number through", () => {
    expect(parseMoneyInput(12.5)).toBe(12.5);
  });

  it.each([
    ["1,500", 1500],
    ["1,234.56", 1234.56],
    ["2500.5", 2500.5],
    ["2840.50", 2840.5],
    ["1,234,567", 1234567],
  ])("reads %s the English way as %d", (input, expected) => {
    expect(parseMoneyInput(input, "en")).toBe(expected);
  });
});

describe("formatMoneyInput", () => {
  it("uses the locale's decimal separator, with no grouping", () => {
    expect(formatMoneyInput(2840, "pt-BR")).toBe("2840,00");
    expect(formatMoneyInput(2840.5, "en")).toBe("2840.50");
  });

  it("reads back what it writes", () => {
    expect(parseMoneyInput(formatMoneyInput(1234.56, "pt-BR"))).toBe(1234.56);
    expect(parseMoneyInput(formatMoneyInput(1234.56, "en"), "en")).toBe(1234.56);
  });
});

describe("currencySymbol", () => {
  it("is the symbol amounts are shown with", () => {
    expect(currencySymbol()).toBe("R$");
  });
});
