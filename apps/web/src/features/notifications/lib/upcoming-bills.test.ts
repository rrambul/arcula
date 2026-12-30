import { describe, it, expect } from "vitest";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { makeTransaction } from "@/test-utils";
import { upcomingBills, upcomingWindow, windowMonths } from "./upcoming-bills";

/** A bill dated the way the API sends it: the calendar date at UTC midnight. */
function bill(date: string, overrides: Parameters<typeof makeTransaction>[0] = {}) {
  return makeTransaction({
    id: date,
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PLANNED,
    date: `${date}T00:00:00.000Z`,
    ...overrides,
  });
}

// 22:00 local: already the next day in UTC for anyone west of Greenwich.
const lateEvening = new Date(2026, 11, 30, 22, 0);

describe("upcomingWindow", () => {
  it("runs from today through seven days ahead on the local calendar", () => {
    expect(upcomingWindow(lateEvening)).toEqual({ from: "2026-12-30", to: "2027-01-06" });
  });

  it("takes a custom length", () => {
    expect(upcomingWindow(new Date(2026, 5, 10, 9), 3)).toEqual({
      from: "2026-06-10",
      to: "2026-06-13",
    });
  });
});

describe("windowMonths", () => {
  it("names one month when the window stays inside it", () => {
    expect(windowMonths({ from: "2026-06-10", to: "2026-06-17" })).toEqual(["2026-06"]);
  });

  it("names both months when the window crosses a month's end", () => {
    expect(windowMonths({ from: "2026-12-30", to: "2027-01-06" })).toEqual(["2026-12", "2027-01"]);
  });
});

describe("upcomingBills", () => {
  const range = { from: "2026-12-30", to: "2027-01-06" };

  it("counts a bill due today and one due on the window's last day", () => {
    const due = upcomingBills([bill("2026-12-30"), bill("2027-01-06")], range);
    expect(due.map((t) => t.id)).toEqual(["2026-12-30", "2027-01-06"]);
  });

  it("leaves out yesterday and the day after the window", () => {
    expect(upcomingBills([bill("2026-12-29"), bill("2027-01-07")], range)).toEqual([]);
  });

  it("reads a plain YYYY-MM-DD date the same way", () => {
    expect(upcomingBills([bill("2026-12-30", { date: "2026-12-30" })], range)).toHaveLength(1);
  });

  it("counts only planned expenses", () => {
    const rows = [
      bill("2026-12-31", { id: "paid", status: TransactionStatus.PAID }),
      bill("2026-12-31", { id: "income", type: TransactionType.RECEIVABLE }),
      bill("2026-12-31", { id: "overdue", status: TransactionStatus.OVERDUE }),
    ];
    expect(upcomingBills(rows, range)).toEqual([]);
  });
});
