import {
  buildMonthSheet,
  currentMonthAt,
  monthFingerprint,
  monthsToSync,
  spreadsheetName,
} from "./month-sheet";
import type { SheetTransactionRow } from "./daos/drive-sheet.dao.interface";

const row = (overrides: Partial<SheetTransactionRow> = {}): SheetTransactionRow => ({
  date: new Date("2026-10-05T00:00:00.000Z"),
  title: "Groceries",
  description: null,
  categoryName: "Food",
  type: "EXPENSE",
  status: "PAID",
  amount: 100.1,
  creditCardName: null,
  fundName: null,
  tags: [],
  linkedTo: null,
  ...overrides,
});

const source = (
  month: string,
  overrides: { count?: number; total?: string; latest?: string; names?: string } = {},
) => ({
  month,
  count: overrides.count ?? 1,
  total: overrides.total ?? "10.00",
  latestUpdate: new Date(overrides.latest ?? "2026-10-01T12:00:00.000Z"),
  names: overrides.names ?? "names-hash",
});

describe("month-sheet", () => {
  describe("buildMonthSheet", () => {
    it("writes one row per transaction with pt-BR labels and expenses negative", () => {
      const sheet = buildMonthSheet(
        [
          row({ creditCardName: "Nubank", tags: ["home", "weekly"], description: "Market" }),
          row({
            type: "RECEIVABLE" as SheetTransactionRow["type"],
            status: "RECEIVED" as SheetTransactionRow["status"],
            title: "Salary",
            amount: 5000,
            categoryName: "Salário",
          }),
        ],
        "pt-BR",
      );

      expect(sheet.tabTitle).toBe("Transações");
      expect(sheet.header[0]).toBe("Data");
      expect(sheet.header[6]).toBe("Valor");
      expect(sheet.rows[0]).toEqual([
        { kind: "date", value: "2026-10-05" },
        { kind: "text", value: "Groceries" },
        { kind: "text", value: "Market" },
        { kind: "text", value: "Food" },
        { kind: "text", value: "Despesa" },
        { kind: "text", value: "Pago" },
        { kind: "money", value: -100.1 },
        { kind: "text", value: "Nubank" },
        null,
        { kind: "text", value: "home, weekly" },
        null,
      ]);
      expect(sheet.rows[1]?.[4]).toEqual({ kind: "text", value: "Receita" });
      expect(sheet.rows[1]?.[6]).toEqual({ kind: "money", value: 5000 });
    });

    it("totals the net in cents so float sums never drift", () => {
      const sheet = buildMonthSheet(
        [row({ amount: 0.1 }), row({ amount: 0.2 }), row({ amount: 0.3 })],
        "en",
      );
      expect(sheet.footer[1]).toEqual({ kind: "text", value: "Total" });
      expect(sheet.footer[6]).toEqual({ kind: "money", value: -0.6 });
      expect(sheet.footer).toHaveLength(sheet.header.length);
    });

    it("uses English labels and marks linked rows", () => {
      const sheet = buildMonthSheet(
        [row({ linkedTo: "investment" }), row({ linkedTo: "goal", fundName: "Trip" })],
        "en",
      );
      expect(sheet.tabTitle).toBe("Transactions");
      expect(sheet.rows[0]?.[10]).toEqual({ kind: "text", value: "Investment" });
      expect(sheet.rows[1]?.[8]).toEqual({ kind: "text", value: "Trip" });
      expect(sheet.rows[1]?.[10]).toEqual({ kind: "text", value: "Goal" });
    });

    it("builds an empty month with a zero total", () => {
      const sheet = buildMonthSheet([], "en");
      expect(sheet.rows).toEqual([]);
      expect(sheet.footer[6]).toEqual({ kind: "money", value: 0 });
    });
  });

  describe("monthFingerprint", () => {
    it("changes with the count, the total, the latest update, the names shown, and the locale", () => {
      const base = monthFingerprint(source("2026-10"), "pt-BR");
      expect(base).toMatch(/^[0-9a-f]{64}$/);
      expect(monthFingerprint(source("2026-10"), "pt-BR")).toBe(base);
      expect(monthFingerprint(source("2026-10", { count: 2 }), "pt-BR")).not.toBe(base);
      expect(monthFingerprint(source("2026-10", { total: "10.01" }), "pt-BR")).not.toBe(base);
      expect(
        monthFingerprint(source("2026-10", { latest: "2026-10-02T00:00:00.000Z" }), "pt-BR"),
      ).not.toBe(base);
      expect(monthFingerprint(source("2026-10", { names: "other-hash" }), "pt-BR")).not.toBe(base);
      expect(monthFingerprint(source("2026-10"), "en")).not.toBe(base);
    });

    it("gives a month with no rows a fingerprint of its own", () => {
      expect(monthFingerprint(undefined, "en")).toBe(monthFingerprint(undefined, "en"));
      expect(monthFingerprint(undefined, "en")).not.toBe(monthFingerprint(source("2026-10"), "en"));
    });
  });

  describe("monthsToSync", () => {
    it("picks new and changed months, nearest to the current month first, later month on a tie", () => {
      const fingerprints = [
        source("2026-01"),
        source("2026-09"),
        source("2026-10"),
        source("2026-11"),
        source("2026-12"),
      ];
      const synced = new Map([["2026-12", monthFingerprint(source("2026-12"), "en")]]);

      const due = monthsToSync({ fingerprints, synced, locale: "en", currentMonth: "2026-10" });

      expect(due.map((d) => d.month)).toEqual(["2026-10", "2026-11", "2026-09", "2026-01"]);
      expect(due[0]?.fingerprint).toBe(monthFingerprint(source("2026-10"), "en"));
    });

    it("rewrites a synced month whose rows are all gone", () => {
      const due = monthsToSync({
        fingerprints: [],
        synced: new Map([["2026-08", "old"]]),
        locale: "en",
        currentMonth: "2026-10",
      });
      expect(due).toEqual([{ month: "2026-08", fingerprint: monthFingerprint(undefined, "en") }]);
    });

    it("leaves out months more than a year ahead", () => {
      const due = monthsToSync({
        fingerprints: [source("2027-10"), source("2027-11")],
        synced: new Map(),
        locale: "en",
        currentMonth: "2026-10",
      });
      expect(due.map((d) => d.month)).toEqual(["2027-10"]);
    });
  });

  describe("currentMonthAt", () => {
    it("turns the month over at midnight in São Paulo, not in UTC", () => {
      expect(currentMonthAt(new Date("2026-11-01T02:59:00.000Z"))).toBe("2026-10");
      expect(currentMonthAt(new Date("2026-11-01T03:00:00.000Z"))).toBe("2026-11");
      expect(currentMonthAt(new Date("2027-01-01T02:00:00.000Z"))).toBe("2026-12");
    });
  });

  it("names the spreadsheet after the month", () => {
    expect(spreadsheetName("2026-10")).toBe("Arcula – 2026-10");
  });
});
