import { describe, it, expect } from "vitest";
import { computeMonthDrop, groupByPlannedMonth, shiftToMonth } from "./move-month";

const item = (id: string, plannedDate: string | Date) => ({ id, plannedDate });

describe("groupByPlannedMonth", () => {
  it("groups items into ascending month sections preserving input order", () => {
    const items = [item("a", "2026-08-10"), item("b", "2026-07-01"), item("c", "2026-08-01")];
    const sections = groupByPlannedMonth(items);
    expect(sections.map((s) => s.month)).toEqual(["2026-07", "2026-08"]);
    expect(sections[1]!.items.map((i) => i.id)).toEqual(["a", "c"]);
  });

  it("buckets ISO datetime strings and Date objects alike", () => {
    const sections = groupByPlannedMonth([
      item("a", "2026-08-01T00:00:00.000Z"),
      item("b", new Date(Date.UTC(2026, 7, 20))),
    ]);
    expect(sections).toHaveLength(1);
    expect(sections[0]!.month).toBe("2026-08");
  });

  it("returns no sections for no items", () => {
    expect(groupByPlannedMonth([])).toEqual([]);
  });
});

describe("shiftToMonth", () => {
  it("keeps the day of month", () => {
    expect(shiftToMonth("2026-07-15T00:00:00.000Z", "2026-08")).toBe("2026-08-15");
  });

  it("clamps to the target month's length", () => {
    expect(shiftToMonth("2026-01-31", "2026-02")).toBe("2026-02-28");
  });

  it("respects leap years", () => {
    expect(shiftToMonth("2028-01-31", "2028-02")).toBe("2028-02-29");
  });

  it("accepts Date input", () => {
    expect(shiftToMonth(new Date(Date.UTC(2026, 6, 5)), "2026-09")).toBe("2026-09-05");
  });

  it("falls back to day 1 when the input string has no day component", () => {
    // Number("") is NaN → the `day || 1` fallback kicks in.
    expect(shiftToMonth("2026-07", "2026-09")).toBe("2026-09-01");
  });
});

describe("computeMonthDrop", () => {
  // Global order includes a hidden item (other tab / purchased) that must keep its slot.
  const a = item("a", "2026-07-10");
  const b = item("b", "2026-07-20");
  const c = item("c", "2026-08-05");
  const hidden = item("h", "2026-07-15");
  const ordered = [a, hidden, b, c];
  const visible = [a, b, c]; // month-grouped display order

  it("reorders within a month without changing the date", () => {
    const result = computeMonthDrop(ordered, visible, "a", { itemId: "b" });
    expect(result).toEqual({ orderedIds: ["b", "h", "a", "c"], plannedDate: null });
  });

  it("dropping on an item in another month shifts the date and takes its slot", () => {
    const result = computeMonthDrop(ordered, visible, "a", { itemId: "c" });
    expect(result).toEqual({ orderedIds: ["b", "h", "c", "a"], plannedDate: "2026-08-10" });
  });

  it("dropping on a month zone appends to that month and shifts the date", () => {
    const result = computeMonthDrop(ordered, visible, "a", { month: "2026-08" });
    expect(result).toEqual({ orderedIds: ["b", "h", "c", "a"], plannedDate: "2026-08-10" });
  });

  it("dropping on the item's own month zone moves it to the end of the section", () => {
    const result = computeMonthDrop(ordered, visible, "a", { month: "2026-07" });
    expect(result).toEqual({ orderedIds: ["b", "h", "a", "c"], plannedDate: null });
  });

  it("dropping the last item on an empty later month changes only the date", () => {
    const result = computeMonthDrop(ordered, visible, "c", { month: "2026-09" });
    expect(result).toEqual({ orderedIds: null, plannedDate: "2026-09-05" });
  });

  describe("backward moves", () => {
    // June item ahead of the July/August ones, hidden item keeps its slot.
    const x = item("x", "2026-06-05");
    const orderedBack = [x, a, hidden, b, c];
    const visibleBack = [x, a, b, c];

    it("dropping on an item in an earlier month shifts the date back and takes its slot", () => {
      const result = computeMonthDrop(orderedBack, visibleBack, "c", { itemId: "a" });
      expect(result).toEqual({ orderedIds: ["x", "c", "h", "a", "b"], plannedDate: "2026-07-05" });
    });

    it("dropping on an earlier month's zone inserts before the following months", () => {
      const result = computeMonthDrop(orderedBack, visibleBack, "c", { month: "2026-06" });
      expect(result).toEqual({ orderedIds: ["x", "c", "h", "a", "b"], plannedDate: "2026-06-05" });
    });

    it("dropping the last item on the previous month's zone changes only the date", () => {
      // c already sits right after July, so appending to July keeps the
      // visible sequence — only the planned date moves back a month.
      const result = computeMonthDrop(orderedBack, visibleBack, "c", { month: "2026-07" });
      expect(result).toEqual({ orderedIds: null, plannedDate: "2026-07-05" });
    });
  });

  it("returns null for no-ops and unknown ids", () => {
    expect(computeMonthDrop(ordered, visible, "a", { itemId: "a" })).toBeNull();
    expect(computeMonthDrop(ordered, visible, "b", { month: "2026-07" })).toBeNull();
    expect(computeMonthDrop(ordered, visible, "nope", { itemId: "a" })).toBeNull();
    expect(computeMonthDrop(ordered, visible, "a", { itemId: "nope" })).toBeNull();
  });
});
