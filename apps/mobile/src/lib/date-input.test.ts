import { afterEach, describe, expect, it } from "vitest";
import { fromDateInput, isValidDateInput, toDateInput, todayInput } from "./date-input";

describe("toDateInput", () => {
  it("formats an ISO datetime to YYYY-MM-DD", () => {
    expect(toDateInput(new Date("2026-06-10T15:30:00.000Z"))).toBe("2026-06-10");
  });

  it("returns an empty string for null/undefined", () => {
    expect(toDateInput(null)).toBe("");
    expect(toDateInput(undefined)).toBe("");
  });
});

describe("isValidDateInput", () => {
  it("accepts a well-formed calendar date", () => {
    expect(isValidDateInput("2026-06-10")).toBe(true);
  });

  it("rejects malformed or impossible dates", () => {
    expect(isValidDateInput("2026-13-40")).toBe(false);
    expect(isValidDateInput("not-a-date")).toBe(false);
    expect(isValidDateInput("2026-6-1")).toBe(false);
  });

  it("rejects a day the month does not have", () => {
    expect(isValidDateInput("2026-02-30")).toBe(false);
  });

  it("accepts a valid date in a timezone ahead of UTC", () => {
    const original = process.env.TZ;
    process.env.TZ = "Asia/Tokyo";
    try {
      expect(isValidDateInput("2026-06-10")).toBe(true);
    } finally {
      process.env.TZ = original;
    }
  });
});

describe("fromDateInput", () => {
  it("returns an ISO string starting with the input date", () => {
    expect(fromDateInput("2026-06-10").startsWith("2026-06-10")).toBe(true);
  });
});

describe("todayInput", () => {
  it("returns a YYYY-MM-DD string", () => {
    expect(todayInput()).toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});

describe("todayInput in Brazil's evening", () => {
  const original = process.env.TZ;
  afterEach(() => {
    process.env.TZ = original;
  });

  it("is still today's local date after 21:00 in UTC-3", () => {
    process.env.TZ = "America/Sao_Paulo";
    // 22:30 on Jan 31 in São Paulo is already Feb 1 in UTC.
    expect(todayInput(new Date("2026-02-01T01:30:00.000Z"))).toBe("2026-01-31");
  });
});
