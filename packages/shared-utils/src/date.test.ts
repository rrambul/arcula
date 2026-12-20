import { describe, it, expect } from "vitest";
import {
  getMonthRange,
  parseMonthString,
  toMonthString,
  toUtcMonth,
  groupByUtcMonth,
  addMonths,
  addUtcMonths,
  getStatementPeriod,
} from "./date";

describe("getMonthRange", () => {
  it("returns correct start and end for January 2026", () => {
    const { start, end } = getMonthRange(2026, 1);

    expect(start).toEqual(new Date(Date.UTC(2026, 0, 1)));
    expect(end).toEqual(new Date(Date.UTC(2026, 0, 31, 23, 59, 59, 999)));
  });

  it("returns correct start and end for February 2024 (leap year)", () => {
    const { start, end } = getMonthRange(2024, 2);

    expect(start).toEqual(new Date(Date.UTC(2024, 1, 1)));
    expect(end).toEqual(new Date(Date.UTC(2024, 1, 29, 23, 59, 59, 999)));
  });

  it("returns correct start and end for February 2025 (non-leap year)", () => {
    const { start, end } = getMonthRange(2025, 2);

    expect(start).toEqual(new Date(Date.UTC(2025, 1, 1)));
    expect(end).toEqual(new Date(Date.UTC(2025, 1, 28, 23, 59, 59, 999)));
  });

  it("returns correct start and end for December 2026", () => {
    const { start, end } = getMonthRange(2026, 12);

    expect(start).toEqual(new Date(Date.UTC(2026, 11, 1)));
    expect(end).toEqual(new Date(Date.UTC(2026, 11, 31, 23, 59, 59, 999)));
  });
});

describe("parseMonthString", () => {
  it("parses YYYY-MM format correctly", () => {
    const result = parseMonthString("2026-04");

    expect(result).toEqual({ year: 2026, month: 4 });
  });

  it("parses single-digit months correctly", () => {
    const result = parseMonthString("2026-01");

    expect(result).toEqual({ year: 2026, month: 1 });
  });

  it("parses December correctly", () => {
    const result = parseMonthString("2026-12");

    expect(result).toEqual({ year: 2026, month: 12 });
  });
});

describe("toMonthString", () => {
  it("formats January as 2026-01", () => {
    const date = new Date(2026, 0, 15);
    const result = toMonthString(date);

    expect(result).toBe("2026-01");
  });

  it("formats December as 2026-12", () => {
    const date = new Date(2026, 11, 15);
    const result = toMonthString(date);

    expect(result).toBe("2026-12");
  });

  it("pads single-digit months with zero", () => {
    const date = new Date(2026, 3, 15);
    const result = toMonthString(date);

    expect(result).toBe("2026-04");
  });
});

describe("toUtcMonth", () => {
  it("reads a UTC-midnight Date in UTC", () => {
    expect(toUtcMonth(new Date(Date.UTC(2026, 7, 1)))).toBe("2026-08");
  });

  it("parses ISO and date-only strings", () => {
    expect(toUtcMonth("2026-08-01T00:00:00.000Z")).toBe("2026-08");
    expect(toUtcMonth("2026-01-31")).toBe("2026-01");
  });

  it("uses the UTC month, not the local one, near a month boundary", () => {
    expect(toUtcMonth("2026-12-31T23:00:00.000Z")).toBe("2026-12");
    expect(toUtcMonth("2027-01-01T00:00:00.000Z")).toBe("2027-01");
    expect(toUtcMonth("2026-07-31T23:30:00-03:00")).toBe("2026-08");
  });

  it("pads single-digit months with zero", () => {
    expect(toUtcMonth(new Date(Date.UTC(2026, 3, 15)))).toBe("2026-04");
  });
});

describe("groupByUtcMonth", () => {
  it("groups date-only rows by their UTC month, keeping their order", () => {
    const rows = [
      { id: "a", date: new Date(Date.UTC(2026, 7, 1)) },
      { id: "b", date: new Date(Date.UTC(2026, 8, 30)) },
      { id: "c", date: "2026-08-31T00:00:00.000Z" },
    ];
    const byMonth = groupByUtcMonth(rows);
    expect([...byMonth.keys()]).toEqual(["2026-08", "2026-09"]);
    expect(byMonth.get("2026-08")?.map((r) => r.id)).toEqual(["a", "c"]);
    expect(byMonth.get("2026-09")?.map((r) => r.id)).toEqual(["b"]);
  });

  it("returns an empty map for no rows", () => {
    expect(groupByUtcMonth([]).size).toBe(0);
  });
});

describe("addMonths", () => {
  it("adds positive months correctly", () => {
    const date = new Date(2026, 0, 15);
    const result = addMonths(date, 3);

    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(3);
    expect(result.getDate()).toBe(15);
  });

  it("adds negative months correctly", () => {
    const date = new Date(2026, 5, 15);
    const result = addMonths(date, -3);

    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(2);
    expect(result.getDate()).toBe(15);
  });

  it("handles year boundary when adding months", () => {
    const date = new Date(2026, 10, 15);
    const result = addMonths(date, 3);

    expect(result.getFullYear()).toBe(2027);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(15);
  });

  it("handles year boundary when subtracting months", () => {
    const date = new Date(2026, 1, 15);
    const result = addMonths(date, -3);

    expect(result.getFullYear()).toBe(2025);
    expect(result.getMonth()).toBe(10);
    expect(result.getDate()).toBe(15);
  });

  it("clamps to the last day when the target month is shorter", () => {
    // Jan 31 + 1 month has no Feb 31 to land on; it must clamp, not roll into March.
    const result = addMonths(new Date(2026, 0, 31), 1);

    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(28);
  });

  it("clamps to Feb 29 in a leap year", () => {
    const result = addMonths(new Date(2024, 0, 31), 1);

    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(29);
  });

  it("clamps when subtracting months too", () => {
    const result = addMonths(new Date(2026, 2, 31), -1);

    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(28);
  });

  it("walks consecutive months from a day-31 base without skipping or repeating", () => {
    // The trend/projection regression: from Jul 31 every month shorter than 31
    // days used to be skipped and the next one emitted twice — Sep -> Oct,
    // Nov -> Dec, Feb -> Mar, Apr -> May, Jun -> Jul.
    const base = new Date(2026, 6, 31);
    const months = Array.from({ length: 12 }, (_, i) => {
      const d = addMonths(base, i);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    });

    expect(months).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
      "2027-03",
      "2027-04",
      "2027-05",
      "2027-06",
    ]);
  });

  it("snaps back to the original day once the month is long enough", () => {
    // Clamping is per-step from the base, so Feb 28 does not pin later months to 28.
    const base = new Date(2026, 0, 31);

    expect(addMonths(base, 1).getDate()).toBe(28); // Feb
    expect(addMonths(base, 2).getDate()).toBe(31); // Mar
    expect(addMonths(base, 3).getDate()).toBe(30); // Apr
  });

  it("preserves the time of day", () => {
    const result = addMonths(new Date(2026, 0, 31, 13, 45, 30, 123), 1);

    expect(result.getHours()).toBe(13);
    expect(result.getMinutes()).toBe(45);
    expect(result.getSeconds()).toBe(30);
    expect(result.getMilliseconds()).toBe(123);
  });

  it("does not mutate original date", () => {
    const date = new Date(2026, 0, 15);
    const original = new Date(date);
    addMonths(date, 3);

    expect(date).toEqual(original);
  });
});

describe("addUtcMonths", () => {
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  it("steps whole months on a calendar date and returns UTC midnight", () => {
    expect(addUtcMonths(new Date("2026-01-15T00:00:00.000Z"), 2).toISOString()).toBe(
      "2026-03-15T00:00:00.000Z",
    );
  });

  it("clamps the day to the end of a shorter month", () => {
    expect(iso(addUtcMonths(new Date("2026-01-31T00:00:00.000Z"), 1))).toBe("2026-02-28");
    expect(iso(addUtcMonths(new Date("2028-01-31T00:00:00.000Z"), 1))).toBe("2028-02-29");
    expect(iso(addUtcMonths(new Date("2026-05-31T00:00:00.000Z"), 1))).toBe("2026-06-30");
  });

  it("steps back with a negative count, clamping the same way", () => {
    expect(iso(addUtcMonths(new Date("2026-05-31T00:00:00.000Z"), -1))).toBe("2026-04-30");
    expect(iso(addUtcMonths(new Date("2026-03-31T00:00:00.000Z"), -13))).toBe("2025-02-28");
  });

  it("crosses year boundaries both ways", () => {
    expect(iso(addUtcMonths(new Date("2026-11-15T00:00:00.000Z"), 3))).toBe("2027-02-15");
    expect(iso(addUtcMonths(new Date("2026-02-15T00:00:00.000Z"), -3))).toBe("2025-11-15");
  });

  it("reads UTC components, so a UTC-midnight date keeps its day whatever the local timezone", () => {
    expect(iso(addUtcMonths(new Date("2026-08-01T00:00:00.000Z"), 0))).toBe("2026-08-01");
  });

  it("drops the time of day and accepts a string", () => {
    expect(addUtcMonths("2026-04-10T15:30:00.000Z", 1).toISOString()).toBe(
      "2026-05-10T00:00:00.000Z",
    );
  });
});

describe("getStatementPeriod", () => {
  it("returns correct period for mid-month closing day", () => {
    const { start, end } = getStatementPeriod(2026, 4, 15);

    expect(start).toEqual(new Date(2026, 2, 16));
    expect(end).toEqual(new Date(2026, 3, 15, 23, 59, 59, 999));
  });

  it("handles January correctly (crosses year boundary)", () => {
    const { start, end } = getStatementPeriod(2026, 1, 10);

    expect(start).toEqual(new Date(2025, 11, 11));
    expect(end).toEqual(new Date(2026, 0, 10, 23, 59, 59, 999));
  });

  it("handles closing day at end of month", () => {
    const { start, end } = getStatementPeriod(2026, 3, 31);

    expect(start).toEqual(new Date(2026, 1, 32));
    expect(end).toEqual(new Date(2026, 2, 31, 23, 59, 59, 999));
  });

  it("handles closing day at start of month", () => {
    const { start, end } = getStatementPeriod(2026, 6, 1);

    expect(start).toEqual(new Date(2026, 4, 2));
    expect(end).toEqual(new Date(2026, 5, 1, 23, 59, 59, 999));
  });
});
