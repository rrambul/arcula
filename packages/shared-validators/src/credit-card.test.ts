import { describe, it, expect } from "vitest";
import {
  createCreditCardSchema,
  creditCardStatementsQuerySchema,
  updateCreditCardSchema,
} from "./credit-card";

describe("createCreditCardSchema", () => {
  const valid = { name: "Visa", creditLimit: 5000, closingDay: 15, dueDay: 25 };

  it("accepts valid input", () => {
    expect(createCreditCardSchema.parse(valid)).toMatchObject(valid);
  });

  it("rejects empty name", () => {
    expect(() => createCreditCardSchema.parse({ ...valid, name: "" })).toThrow(/name is required/i);
  });

  it("rejects zero credit limit", () => {
    expect(() => createCreditCardSchema.parse({ ...valid, creditLimit: 0 })).toThrow(/positive/i);
  });

  it("rejects negative credit limit", () => {
    expect(() => createCreditCardSchema.parse({ ...valid, creditLimit: -100 })).toThrow(
      /positive/i,
    );
  });

  it("rejects closing day below 1", () => {
    expect(() => createCreditCardSchema.parse({ ...valid, closingDay: 0 })).toThrow();
  });

  it("rejects closing day above 31", () => {
    expect(() => createCreditCardSchema.parse({ ...valid, closingDay: 32 })).toThrow();
  });

  it("rejects due day below 1", () => {
    expect(() => createCreditCardSchema.parse({ ...valid, dueDay: 0 })).toThrow();
  });

  it("rejects due day above 31", () => {
    expect(() => createCreditCardSchema.parse({ ...valid, dueDay: 32 })).toThrow();
  });

  it("rejects non-integer closing day", () => {
    expect(() => createCreditCardSchema.parse({ ...valid, closingDay: 15.5 })).toThrow();
  });

  it("accepts optional brand and color", () => {
    const result = createCreditCardSchema.parse({ ...valid, brand: "Visa", color: "#0066FF" });
    expect(result.brand).toBe("Visa");
    expect(result.color).toBe("#0066FF");
  });
});

describe("updateCreditCardSchema", () => {
  it("accepts partial input", () => {
    expect(updateCreditCardSchema.parse({ name: "Updated" })).toMatchObject({ name: "Updated" });
  });
});

describe("creditCardStatementsQuerySchema", () => {
  it("accepts a YYYY-MM month", () => {
    expect(creditCardStatementsQuerySchema.parse({ month: "2026-12" })).toEqual({
      month: "2026-12",
    });
  });

  it("requires the month", () => {
    expect(() => creditCardStatementsQuerySchema.parse({})).toThrow();
  });

  it("rejects a month that is not YYYY-MM", () => {
    expect(() => creditCardStatementsQuerySchema.parse({ month: "2026-13" })).toThrow(/YYYY-MM/);
    expect(() => creditCardStatementsQuerySchema.parse({ month: "12/2026" })).toThrow(/YYYY-MM/);
  });
});
