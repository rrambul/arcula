import { describe, expect, it } from "vitest";

import { parseDecimalInput, parsePreciseDecimalInput } from "./decimal-input";

describe("parseDecimalInput", () => {
  it("accepts a dot or a decimal comma", () => {
    expect(parseDecimalInput("12.5")).toBe(12.5);
    expect(parseDecimalInput("12,5")).toBe(12.5);
    expect(parseDecimalInput("")).toBe(0);
    expect(parseDecimalInput("abc")).toBeNaN();
  });

  it("reads pt-BR amounts: dots group thousands, the comma is the decimal", () => {
    expect(parseDecimalInput("1.234,56")).toBe(1234.56);
    expect(parseDecimalInput("1.234.567,89")).toBe(1234567.89);
    expect(parseDecimalInput("1234,56")).toBe(1234.56);
    expect(parseDecimalInput("0,99")).toBe(0.99);
    expect(parseDecimalInput("1.500")).toBe(1500);
    expect(parseDecimalInput("12.345.678")).toBe(12345678);
    expect(parseDecimalInput("R$ 1.234,56")).toBe(1234.56);
    expect(parseDecimalInput(" 1.234,56 ")).toBe(1234.56);
  });

  it("reads plain and en-style amounts: the dot is the decimal", () => {
    expect(parseDecimalInput("1234.56")).toBe(1234.56);
    expect(parseDecimalInput("1234.5")).toBe(1234.5);
    expect(parseDecimalInput("1,234.56")).toBe(1234.56);
    expect(parseDecimalInput("0.5")).toBe(0.5);
    expect(parseDecimalInput("42")).toBe(42);
    // What String(amount) gives when editing or after a receipt scan.
    expect(parseDecimalInput(String(42.5))).toBe(42.5);
    expect(parseDecimalInput(String(1234.56))).toBe(1234.56);
  });

  it("handles a trailing or leading decimal separator", () => {
    expect(parseDecimalInput("12,")).toBe(12);
    expect(parseDecimalInput("12.")).toBe(12);
    expect(parseDecimalInput(",5")).toBe(0.5);
  });

  it("rejects malformed amounts", () => {
    expect(parseDecimalInput("1,2,3")).toBeNaN();
    expect(parseDecimalInput("1.2.3")).toBeNaN();
    expect(parseDecimalInput("1.23,45")).toBeNaN();
    expect(parseDecimalInput("12,34.56")).toBeNaN();
    expect(parseDecimalInput(",")).toBeNaN();
    expect(parseDecimalInput(".")).toBeNaN();
    expect(parseDecimalInput("-5")).toBeNaN();
    expect(parseDecimalInput("12a")).toBeNaN();
  });
});

describe("parsePreciseDecimalInput", () => {
  it.each([
    ["1.125", 1.125],
    ["1,125", 1.125],
    ["0.005", 0.005],
    ["6.125", 6.125],
    ["12,5", 12.5],
    ["110", 110],
    ["0.00012345", 0.00012345],
  ])("reads a lone separator as the decimal point: %s → %s", (raw, expected) => {
    expect(parsePreciseDecimalInput(raw)).toBe(expected);
  });

  it("reads input with both separators like money", () => {
    expect(parsePreciseDecimalInput("1.234,56")).toBe(1234.56);
    expect(parsePreciseDecimalInput("1,234.56")).toBe(1234.56);
  });

  it("rejects what parseDecimalInput rejects", () => {
    expect(parsePreciseDecimalInput("abc")).toBeNaN();
  });
});
