import { describe, it, expect } from "vitest";
import { nextMonthKey, plannedMonthKey } from "./planned-month-key";

describe("plannedMonthKey", () => {
  it("reads the month from an ISO string without a timezone shift", () => {
    expect(plannedMonthKey("2026-08-01T00:00:00.000Z")).toBe("2026-08");
  });

  it("reads a Date in UTC", () => {
    expect(plannedMonthKey(new Date(Date.UTC(2026, 7, 1)))).toBe("2026-08");
  });
});

describe("nextMonthKey", () => {
  it("advances within a year", () => {
    expect(nextMonthKey("2026-07")).toBe("2026-08");
  });

  it("rolls over December to January", () => {
    expect(nextMonthKey("2026-12")).toBe("2027-01");
  });
});
