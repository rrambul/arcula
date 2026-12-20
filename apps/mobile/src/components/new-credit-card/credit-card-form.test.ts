import { describe, expect, it } from "vitest";

import { COLOR_PALETTE } from "@/components/ui";
import { makeCreditCard } from "../../test-utils";
import {
  buildCreditCardPayload,
  canSaveCreditCard,
  initialCreditCardForm,
  type CreditCardFormState,
} from "./credit-card-form";

function form(overrides: Partial<CreditCardFormState> = {}): CreditCardFormState {
  return {
    ...initialCreditCardForm(),
    name: "Nubank",
    creditLimit: "5000",
    closingDay: "10",
    dueDay: "17",
    ...overrides,
  };
}

describe("initialCreditCardForm", () => {
  it("starts a new card blank with the first palette color", () => {
    expect(initialCreditCardForm()).toEqual({
      name: "",
      brand: "",
      creditLimit: "",
      closingDay: "",
      dueDay: "",
      color: COLOR_PALETTE[0],
    });
  });

  it("prefills every field from an existing card", () => {
    const existing = makeCreditCard({
      name: "Inter",
      brand: "Visa",
      creditLimit: 3000,
      closingDay: 5,
      dueDay: 12,
      color: "#6366f1",
    });
    expect(initialCreditCardForm(existing)).toEqual({
      name: "Inter",
      brand: "Visa",
      creditLimit: "3000",
      closingDay: "5",
      dueDay: "12",
      color: "#6366f1",
    });
  });

  it("falls back to the first palette color and blank brand when they are null", () => {
    const existing = makeCreditCard({ brand: null, color: null });
    expect(initialCreditCardForm(existing)).toMatchObject({ brand: "", color: COLOR_PALETTE[0] });
  });
});

describe("canSaveCreditCard", () => {
  it("allows a complete form", () => {
    expect(canSaveCreditCard(form(), false)).toBe(true);
  });

  it("blocks while a request is in flight", () => {
    expect(canSaveCreditCard(form(), true)).toBe(false);
  });

  it.each([
    ["a blank name", { name: "  " }],
    ["a zero limit", { creditLimit: "0" }],
    ["a malformed limit", { creditLimit: "abc" }],
    ["a closing day of 0", { closingDay: "0" }],
    ["a closing day of 32", { closingDay: "32" }],
    ["no due day", { dueDay: "" }],
    ["a due day of 32", { dueDay: "32" }],
  ])("blocks %s", (_label, overrides) => {
    expect(canSaveCreditCard(form(overrides), false)).toBe(false);
  });
});

describe("buildCreditCardPayload", () => {
  it("trims text, reads a decimal comma and parses the days", () => {
    expect(
      buildCreditCardPayload(
        form({ name: " Nubank ", brand: " Mastercard ", creditLimit: "5000,50", color: "#10b981" }),
      ),
    ).toEqual({
      name: "Nubank",
      brand: "Mastercard",
      creditLimit: 5000.5,
      closingDay: 10,
      dueDay: 17,
      color: "#10b981",
    });
  });

  it("sends a blank brand as null", () => {
    expect(buildCreditCardPayload(form({ brand: "  " })).brand).toBeNull();
  });
});
