import { describe, it, expect } from "vitest";
import {
  defaultPlanMonth,
  itemFormValues,
  listFormValues,
  parsePriceInput,
  parseQuantityInput,
  planFormValues,
  planListFormSchema,
  toPlanRequest,
} from "./purchase-list-form";
import { makePurchaseListItem } from "@/test-utils";

describe("listFormValues", () => {
  it("is blank for a new list", () => {
    expect(listFormValues()).toEqual({ name: "", notes: "" });
  });

  it("starts from the list being renamed, with null notes as empty", () => {
    expect(listFormValues({ name: "Party", notes: null })).toEqual({ name: "Party", notes: "" });
    expect(listFormValues({ name: "Party", notes: "Sat" })).toEqual({
      name: "Party",
      notes: "Sat",
    });
  });
});

describe("itemFormValues", () => {
  it("copies the item, turning null text into empty fields", () => {
    const item = makePurchaseListItem({ name: "Cake", unitPrice: 80, quantity: 2, store: null });
    expect(itemFormValues(item)).toEqual({
      name: "Cake",
      unitPrice: 80,
      quantity: 2,
      bought: false,
      store: "",
      link: "",
      notes: "",
    });
  });
});

describe("number inputs", () => {
  it("reads a blank price as free and a blank quantity as one", () => {
    expect(parsePriceInput("")).toBe(0);
    expect(parsePriceInput(undefined)).toBe(0);
    expect(parseQuantityInput("")).toBe(1);
    expect(parseQuantityInput(null)).toBe(1);
  });

  it("parses typed numbers, leaving garbage as NaN for the schema to reject", () => {
    expect(parsePriceInput("12.5")).toBe(12.5);
    expect(parseQuantityInput("3")).toBe(3);
    expect(parsePriceInput("abc")).toBeNaN();
  });
});

describe("plan form", () => {
  it("defaults to the month after today", () => {
    expect(defaultPlanMonth(new Date(2026, 10, 24))).toBe("2026-12");
    expect(defaultPlanMonth(new Date(2026, 11, 31))).toBe("2027-01");
  });

  it("starts with the short term and essentials, prefilling list and month when known", () => {
    expect(planFormValues({}, new Date(2026, 10, 24))).toEqual({
      listId: "",
      month: "2026-12",
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
    });
    expect(planFormValues({ listId: "l1", month: "2027-03" })).toMatchObject({
      listId: "l1",
      month: "2027-03",
    });
  });

  it("requires a list and a real month, with i18n-key messages", () => {
    const result = planListFormSchema.safeParse({ listId: "", month: "2027-13" });
    expect(result.success).toBe(false);
    const messages = result.error?.issues.map((i) => i.message);
    expect(messages).toEqual(expect.arrayContaining(["listRequired", "monthRequired"]));
  });

  it("builds the plan request on the 1st of the month", () => {
    const values = planListFormSchema.parse({
      listId: "l1",
      month: "2027-03",
      tier: "LUXURY",
    });
    expect(toPlanRequest(values)).toEqual({
      id: "l1",
      data: { plannedDate: "2027-03-01", category: "SHORT_TERM", tier: "LUXURY" },
    });
  });
});
