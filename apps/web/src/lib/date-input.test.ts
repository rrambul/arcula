import { describe, it, expect } from "vitest";
import {
  fromOptionalDateInput,
  localDay,
  toDateInputValue,
  toOptionalDateInputValue,
  todayFormDate,
} from "./date-input";

describe("toDateInputValue", () => {
  it("formats a Date as its UTC YYYY-MM-DD", () => {
    expect(toDateInputValue(new Date("2026-06-05T00:00:00Z"))).toBe("2026-06-05");
  });

  it("cuts a string down to its date part", () => {
    expect(toDateInputValue("2026-06-05T10:00:00Z")).toBe("2026-06-05");
  });

  it("shows an empty input for an invalid date instead of throwing", () => {
    expect(toDateInputValue(new Date(""))).toBe("");
  });
});

describe("toOptionalDateInputValue", () => {
  it("shows an empty input for no date", () => {
    expect(toOptionalDateInputValue(null)).toBe("");
    expect(toOptionalDateInputValue(undefined)).toBe("");
  });

  it("formats a date like toDateInputValue", () => {
    expect(toOptionalDateInputValue(new Date("2026-06-05T00:00:00Z"))).toBe("2026-06-05");
  });
});

describe("fromOptionalDateInput", () => {
  it("reads a cleared input as no date", () => {
    expect(fromOptionalDateInput("")).toBeNull();
  });

  it("reads a day as that day at UTC midnight", () => {
    expect(fromOptionalDateInput("2027-09-01")).toEqual(new Date("2027-09-01T00:00:00Z"));
  });
});

describe("localDay / todayFormDate", () => {
  it("uses the local calendar day", () => {
    const lateEvening = new Date(2026, 11, 14, 23, 30);
    expect(localDay(lateEvening)).toBe("2026-12-14");
    expect(todayFormDate(lateEvening)).toEqual(new Date("2026-12-14T00:00:00Z"));
  });
});
