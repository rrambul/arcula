import { describe, it, expect } from "vitest";
import type { InstallmentTransaction } from "../api/use-installments";
import {
  isAllSelected,
  remainingSelection,
  sortedInstallmentRows,
  toggleAllSelection,
  toggleSelection,
} from "./installment-selection";

const row = (
  id: string,
  installmentNumber: number | null,
  status = "PLANNED",
): InstallmentTransaction => ({
  id,
  installmentNumber,
  status,
  amount: 100,
  date: "2026-01-15",
  title: `Laptop (${installmentNumber ?? 0}/3)`,
});

const rows = [row("a", 1, "PAID"), row("b", 2), row("c", 3)];

describe("sortedInstallmentRows", () => {
  it("orders the parcelas by installment number", () => {
    expect(sortedInstallmentRows([row("c", 3), row("a", 1), row("b", 2)]).map((r) => r.id)).toEqual(
      ["a", "b", "c"],
    );
  });

  it("treats a missing number as 0 and copes with no transactions", () => {
    expect(sortedInstallmentRows([row("b", 2), row("x", null)]).map((r) => r.id)).toEqual([
      "x",
      "b",
    ]);
    expect(sortedInstallmentRows(undefined)).toEqual([]);
  });

  it("does not mutate the input", () => {
    const input = [row("c", 3), row("a", 1)];
    sortedInstallmentRows(input);
    expect(input.map((r) => r.id)).toEqual(["c", "a"]);
  });
});

describe("isAllSelected", () => {
  it("is true only when every row is selected", () => {
    expect(isAllSelected(["a", "b", "c"], rows)).toBe(true);
    expect(isAllSelected(["a", "b"], rows)).toBe(false);
  });

  it("is never true for an empty table", () => {
    expect(isAllSelected([], [])).toBe(false);
  });
});

describe("toggleSelection", () => {
  it("adds a row that is not selected and removes one that is", () => {
    expect(toggleSelection([], "a")).toEqual(["a"]);
    expect(toggleSelection(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("toggleAllSelection", () => {
  it("selects every row, and clears the selection once everything is selected", () => {
    expect(toggleAllSelection([], rows)).toEqual(["a", "b", "c"]);
    expect(toggleAllSelection(["b"], rows)).toEqual(["a", "b", "c"]);
    expect(toggleAllSelection(["a", "b", "c"], rows)).toEqual([]);
  });
});

describe("remainingSelection", () => {
  it("selects from the first unpaid parcela to the end", () => {
    expect(remainingSelection(rows)).toEqual(["b", "c"]);
  });

  it("selects everything when nothing is paid yet", () => {
    expect(remainingSelection([row("a", 1), row("b", 2)])).toEqual(["a", "b"]);
  });

  it("is null when every parcela is paid", () => {
    expect(remainingSelection([row("a", 1, "PAID"), row("b", 2, "PAID")])).toBeNull();
    expect(remainingSelection([])).toBeNull();
  });
});
