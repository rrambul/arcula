import { describe, it, expect } from "vitest";
import { makeInstallmentPurchase } from "@/test-utils";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import { buildTimeline } from "./installment-timeline";

const tx = (
  id: string,
  installmentNumber: number,
  date: string,
  status = "PLANNED",
  amount = 100,
) => ({
  id,
  installmentNumber,
  date,
  status,
  amount,
  title: `Parcela ${installmentNumber}`,
});

const purchase = (overrides: Record<string, unknown>) =>
  makeInstallmentPurchase(overrides) as unknown as InstallmentPurchaseWithDetails;

describe("buildTimeline", () => {
  it("keeps the unfinished purchases, soonest to finish first, ties by title", () => {
    const grid = buildTimeline(
      [
        purchase({
          id: "late",
          title: "Sofa",
          firstInstallmentDate: "2026-01-15",
          numInstallments: 6,
          paidCount: 0,
          transactions: [],
        }),
        purchase({
          id: "done",
          title: "TV",
          firstInstallmentDate: "2025-01-15",
          numInstallments: 2,
          paidCount: 2,
          transactions: [],
        }),
        purchase({
          id: "b",
          title: "Bike",
          firstInstallmentDate: "2026-02-15",
          numInstallments: 2,
          paidCount: 0,
          transactions: [],
        }),
        purchase({
          id: "a",
          title: "Air fryer",
          firstInstallmentDate: "2026-02-15",
          numInstallments: 2,
          paidCount: 0,
          transactions: [],
        }),
      ],
      "2026-03",
    );
    expect(grid.rows.map((p) => p.id)).toEqual(["a", "b", "late"]);
  });

  it("files each parcela under its month and totals the months", () => {
    const grid = buildTimeline(
      [
        purchase({
          id: "p1",
          firstInstallmentDate: "2026-03-10",
          numInstallments: 2,
          paidCount: 0,
          transactions: [
            tx("t1", 1, "2026-03-10", "PLANNED", 100),
            tx("t2", 2, "2026-04-10", "PLANNED", 100),
          ],
        }),
        purchase({
          id: "p2",
          firstInstallmentDate: "2026-04-01",
          numInstallments: 1,
          paidCount: 0,
          transactions: [tx("t3", 1, "2026-04-01", "PLANNED", 50)],
        }),
      ],
      "2026-03",
    );
    expect(grid.cells.get("p1")?.get("2026-03")?.id).toBe("t1");
    expect(grid.cells.get("p1")?.get("2026-04")?.id).toBe("t2");
    expect(grid.cells.get("p2")?.get("2026-04")?.id).toBe("t3");
    expect(grid.totals.get("2026-03")).toBe(100);
    expect(grid.totals.get("2026-04")).toBe(150);
  });

  it("buckets date-only values by their UTC month", () => {
    const grid = buildTimeline(
      [
        purchase({
          id: "p",
          firstInstallmentDate: "2026-03-01",
          numInstallments: 1,
          paidCount: 0,
          transactions: [tx("t", 1, "2026-03-01")],
        }),
      ],
      "2026-03",
    );
    expect(grid.cells.get("p")?.has("2026-03")).toBe(true);
  });

  it("spans from the current month to the last parcela, hiding fully paid history", () => {
    const grid = buildTimeline(
      [
        purchase({
          id: "p",
          firstInstallmentDate: "2026-01-10",
          numInstallments: 5,
          paidCount: 2,
          transactions: [
            tx("t1", 1, "2026-01-10", "PAID"),
            tx("t2", 2, "2026-02-10", "PAID"),
            tx("t3", 3, "2026-03-10"),
            tx("t4", 4, "2026-04-10"),
            tx("t5", 5, "2026-05-10"),
          ],
        }),
      ],
      "2026-03",
    );
    expect(grid.months).toEqual(["2026-03", "2026-04", "2026-05"]);
  });

  it("reaches back to the earliest overdue month", () => {
    const grid = buildTimeline(
      [
        purchase({
          id: "p",
          firstInstallmentDate: "2026-01-10",
          numInstallments: 3,
          paidCount: 0,
          transactions: [
            tx("t1", 1, "2026-01-10", "OVERDUE"),
            tx("t2", 2, "2026-02-10"),
            tx("t3", 3, "2026-03-10"),
          ],
        }),
      ],
      "2026-03",
    );
    expect(grid.months).toEqual(["2026-01", "2026-02", "2026-03"]);
  });

  it("shows at least the current month when every parcela is already behind it", () => {
    const grid = buildTimeline(
      [
        purchase({
          id: "p",
          firstInstallmentDate: "2026-01-10",
          numInstallments: 1,
          paidCount: 0,
          transactions: [tx("t1", 1, "2026-01-10", "PAID")],
        }),
      ],
      "2026-03",
    );
    expect(grid.months).toEqual(["2026-03"]);
  });

  it("has no columns without unfinished purchases", () => {
    const grid = buildTimeline(
      [purchase({ numInstallments: 1, paidCount: 1, transactions: [] })],
      "2026-03",
    );
    expect(grid.rows).toEqual([]);
    expect(grid.months).toEqual([]);
  });

  it("counts the bought and the merely planned purchases separately", () => {
    const grid = buildTimeline(
      [
        purchase({ id: "a", isPlanned: false, paidCount: 0, transactions: [] }),
        purchase({ id: "b", isPlanned: true, paidCount: 0, transactions: [] }),
        purchase({ id: "c", isPlanned: true, paidCount: 0, transactions: [] }),
      ],
      "2026-03",
    );
    expect(grid.activeCount).toBe(1);
    expect(grid.plannedCount).toBe(2);
  });
});
