import { describe, it, expect } from "vitest";
import { csvFormatFor } from "./transaction-export";

describe("csvFormatFor", () => {
  it("writes pt-BR files with semicolons and comma decimals", () => {
    const format = csvFormatFor("pt-BR");
    expect(format.delimiter).toBe(";");
    expect(format.amount(780.45)).toBe("780,45");
    expect(format.amount(2900)).toBe("2900,00");
  });

  it("writes English files with commas and dot decimals", () => {
    const format = csvFormatFor("en");
    expect(format.delimiter).toBe(",");
    expect(format.amount(780.45)).toBe("780.45");
  });
});
