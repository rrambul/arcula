import { describe, it, expect } from "vitest";
import { isoDateToUtc, limitUsage, statementView, todayIso } from "./statement";

describe("isoDateToUtc", () => {
  it("reads a calendar date as UTC midnight", () => {
    expect(isoDateToUtc("2026-06-05").toISOString()).toBe("2026-06-05T00:00:00.000Z");
  });
});

describe("todayIso", () => {
  it("formats the local calendar date with padded month and day", () => {
    expect(todayIso(new Date(2026, 0, 7, 23, 30))).toBe("2026-01-07");
  });

  it("defaults to now", () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("statementView", () => {
  const statement = {
    cycleEnd: "2026-06-05",
    dueDate: "2026-06-12",
    statementTotal: 450.3,
    statementPaid: 300.1,
  };

  it("is open through its closing day and closed after it", () => {
    expect(statementView(statement, "2026-06-05").closed).toBe(false);
    expect(statementView(statement, "2026-06-06").closed).toBe(true);
    expect(statementView(statement, "2026-05-20").closed).toBe(false);
  });

  it("works out what is left to pay, in cents", () => {
    expect(statementView(statement, "2026-06-01")).toMatchObject({
      toPay: 150.2,
      empty: false,
      paid: false,
    });
  });

  it("is paid when something is on it and every part is paid", () => {
    expect(statementView({ ...statement, statementPaid: 450.3 }, "2026-06-10")).toMatchObject({
      toPay: 0,
      paid: true,
    });
  });

  it("is overdue only after its due date, and only with something to pay", () => {
    expect(statementView(statement, "2026-06-12").overdue).toBe(false);
    expect(statementView(statement, "2026-06-13").overdue).toBe(true);
    expect(statementView({ ...statement, statementPaid: 450.3 }, "2026-06-13").overdue).toBe(false);
  });

  it("is empty, not paid, with nothing on it", () => {
    expect(
      statementView({ ...statement, statementTotal: 0, statementPaid: 0 }, "2026-06-10"),
    ).toMatchObject({ toPay: 0, empty: true, paid: false });
  });
});

describe("limitUsage", () => {
  it("gives what is available and the share used", () => {
    expect(limitUsage(5000, 1250)).toEqual({
      available: 3750,
      pct: 25,
      overLimit: false,
      nearLimit: false,
    });
  });

  it("flags a card at 80% or more as near its limit", () => {
    expect(limitUsage(5000, 4000)).toMatchObject({ nearLimit: true, overLimit: false });
    expect(limitUsage(5000, 5000)).toMatchObject({ available: 0, nearLimit: true, pct: 100 });
  });

  it("goes negative over the limit and keeps the bar full", () => {
    expect(limitUsage(5000, 5200.5)).toEqual({
      available: -200.5,
      pct: 100,
      overLimit: true,
      nearLimit: false,
    });
  });

  it("shows an unused card as empty", () => {
    expect(limitUsage(5000, 0)).toMatchObject({ available: 5000, pct: 0 });
  });

  it("does not divide by a zero limit", () => {
    expect(limitUsage(0, 0)).toMatchObject({ pct: 0, overLimit: false });
    expect(limitUsage(0, 10)).toMatchObject({ pct: 100, overLimit: true });
  });
});
