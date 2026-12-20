import { describe, expect, it } from "vitest";

import { makeFund } from "../../test-utils";
import {
  buildFundPayload,
  canSaveFund,
  fundDatesValid,
  initialFundForm,
  type FundFormState,
} from "./fund-form";

const NOW = new Date("2026-06-10T12:00:00.000Z");

function form(overrides: Partial<FundFormState> = {}): FundFormState {
  return { ...initialFundForm(), name: "Vacation", amount: "500", ...overrides };
}

describe("initialFundForm", () => {
  it("starts a new goal blank", () => {
    expect(initialFundForm()).toEqual({
      name: "",
      amount: "",
      target: "",
      description: "",
      deadline: "",
      categoryId: null,
    });
  });

  it("prefills every field from an existing goal", () => {
    const existing = makeFund({
      name: "Trip",
      amount: 300,
      targetAmount: 5000,
      description: "Japan",
      deadline: new Date("2027-03-01"),
      categoryId: "category-1",
    });
    expect(initialFundForm(existing)).toEqual({
      name: "Trip",
      amount: "300",
      target: "5000",
      description: "Japan",
      deadline: "2027-03-01",
      categoryId: "category-1",
    });
  });
});

describe("canSaveFund", () => {
  it("allows a named goal with a positive amount", () => {
    expect(canSaveFund(form(), false)).toBe(true);
  });

  it("allows a goal that starts at zero, typed or left blank", () => {
    expect(canSaveFund(form({ amount: "0" }), false)).toBe(true);
    expect(canSaveFund(form({ amount: "" }), false)).toBe(true);
  });

  it("blocks a blank name, a malformed amount or a request in flight", () => {
    expect(canSaveFund(form({ name: " " }), false)).toBe(false);
    expect(canSaveFund(form({ amount: "abc" }), false)).toBe(false);
    expect(canSaveFund(form(), true)).toBe(false);
  });
});

describe("buildFundPayload", () => {
  it("builds a new goal dated now", () => {
    expect(
      buildFundPayload(
        form({
          name: " Vacation ",
          amount: "500,50",
          target: "3000",
          description: " Beach ",
          deadline: "2026-12-01",
          categoryId: "category-1",
        }),
        undefined,
        NOW,
      ),
    ).toEqual({
      name: "Vacation",
      amount: 500.5,
      targetAmount: 3000,
      description: "Beach",
      deadline: "2026-12-01T00:00:00.000Z",
      categoryId: "category-1",
      date: "2026-06-10T12:00:00.000Z",
    });
  });

  it("sends a blank starting amount as 0", () => {
    expect(buildFundPayload(form({ amount: "" }), undefined, NOW).amount).toBe(0);
  });

  it("keeps the stored date of the goal being edited", () => {
    expect(
      buildFundPayload(form(), makeFund({ date: new Date("2026-01-01T00:00:00.000Z") }), NOW).date,
    ).toBe("2026-01-01T00:00:00.000Z");
  });

  it("sends a blank, zero or malformed target as null", () => {
    expect(buildFundPayload(form({ target: " " }), undefined, NOW).targetAmount).toBeNull();
    expect(buildFundPayload(form({ target: "0" }), undefined, NOW).targetAmount).toBeNull();
    expect(buildFundPayload(form({ target: "abc" }), undefined, NOW).targetAmount).toBeNull();
  });

  it("sends blank text and no deadline as null", () => {
    const payload = buildFundPayload(form({ description: "  ", deadline: "" }), undefined, NOW);
    expect(payload.description).toBeNull();
    expect(payload.deadline).toBeNull();
  });
});

describe("fundDatesValid", () => {
  it("accepts no deadline or a valid one", () => {
    expect(fundDatesValid(form({ deadline: "" }))).toBe(true);
    expect(fundDatesValid(form({ deadline: "  " }))).toBe(true);
    expect(fundDatesValid(form({ deadline: "2026-12-31" }))).toBe(true);
  });

  it("rejects a malformed or impossible deadline", () => {
    expect(fundDatesValid(form({ deadline: "2026-13-45" }))).toBe(false);
    expect(fundDatesValid(form({ deadline: " 2026-12-31" }))).toBe(false);
  });
});
