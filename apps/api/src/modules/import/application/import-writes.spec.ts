import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { planImportWrites } from "./import-writes";

describe("planImportWrites", () => {
  const userId = "user-1";
  let ids: number;
  const newId = () => `purchase-${++ids}`;

  beforeEach(() => {
    ids = 0;
  });

  const plainRow = (over: Record<string, unknown> = {}) => ({
    categoryId: "cat-1",
    title: "Coffee",
    description: null,
    amount: 12.5,
    date: new Date("2026-06-10"),
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
    ...over,
  });

  const installmentRow = (over: Record<string, unknown> = {}) =>
    plainRow({
      title: "NETSHOES",
      amount: 50,
      date: new Date("2026-06-01"),
      status: TransactionStatus.PLANNED,
      installmentNumber: 3,
      installmentTotal: 10,
      ...over,
    });

  const iso = (d: Date) => d.toISOString().slice(0, 10);

  it("keeps plain rows as they are, on the given card", () => {
    const writes = planImportWrites(
      userId,
      "card-1",
      [plainRow(), plainRow({ title: "Lunch" })],
      newId,
    );

    expect(writes.purchases).toEqual([]);
    expect(writes.plainCount).toBe(2);
    expect(writes.transactions).toHaveLength(2);
    expect(writes.transactions[0]).toEqual({
      userId,
      categoryId: "cat-1",
      creditCardId: "card-1",
      title: "Coffee",
      description: null,
      amount: 12.5,
      date: new Date("2026-06-10"),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
    });
  });

  it("expands an installment row into a full purchase + schedule", () => {
    const writes = planImportWrites(userId, "card-9", [installmentRow()], newId);

    // total = 50 * 10; schedule back-dated 2 months from June -> April
    expect(writes.purchases).toEqual([
      {
        id: "purchase-1",
        userId,
        creditCardId: "card-9",
        fundId: null,
        title: "NETSHOES",
        description: null,
        totalAmount: 500,
        numInstallments: 10,
        firstInstallmentDate: new Date("2026-04-01T00:00:00.000Z"),
        isPlanned: false,
      },
    ]);
    expect(writes.plainCount).toBe(0);
    expect(writes.transactions).toHaveLength(10);
    expect(writes.transactions[0]).toMatchObject({
      installmentPurchaseId: "purchase-1",
      installmentNumber: 1,
      amount: 50,
      status: TransactionStatus.PLANNED,
      creditCardId: "card-9",
      type: TransactionType.EXPENSE,
      title: "NETSHOES (1/10)",
    });
  });

  it("points each plan's parcelas at its own new id", () => {
    const writes = planImportWrites(
      userId,
      null,
      [
        installmentRow({ installmentTotal: 2, installmentNumber: 1 }),
        installmentRow({ title: "TV", installmentTotal: 3, installmentNumber: 1 }),
      ],
      newId,
    );

    expect(writes.purchases.map((p) => p.id)).toEqual(["purchase-1", "purchase-2"]);
    expect(writes.transactions.map((t) => t.installmentPurchaseId)).toEqual([
      "purchase-1",
      "purchase-1",
      "purchase-2",
      "purchase-2",
      "purchase-2",
    ]);
  });

  it("lists the parcelas before the plain rows", () => {
    const writes = planImportWrites(
      userId,
      null,
      [plainRow(), installmentRow({ installmentTotal: 2, installmentNumber: 1 })],
      newId,
    );

    expect(writes.transactions.map((t) => t.title)).toEqual([
      "NETSHOES (1/2)",
      "NETSHOES (2/2)",
      "Coffee",
    ]);
    expect(writes.plainCount).toBe(1);
  });

  describe("the status of the parcelas", () => {
    it("gives the statement line and the parcelas billed before it the line's status", () => {
      const writes = planImportWrites(
        userId,
        null,
        [
          installmentRow({
            status: TransactionStatus.PAID,
            installmentNumber: 3,
            installmentTotal: 5,
          }),
        ],
        newId,
      );

      expect(writes.transactions.map((t) => t.status)).toEqual([
        TransactionStatus.PAID,
        TransactionStatus.PAID,
        TransactionStatus.PAID,
        TransactionStatus.PLANNED,
        TransactionStatus.PLANNED,
      ]);
    });

    it("leaves the whole plan planned when the statement line is planned", () => {
      const writes = planImportWrites(
        userId,
        null,
        [
          installmentRow({
            status: TransactionStatus.PLANNED,
            installmentNumber: 2,
            installmentTotal: 3,
          }),
        ],
        newId,
      );

      expect(writes.transactions.every((t) => t.status === TransactionStatus.PLANNED)).toBe(true);
    });
  });

  describe("back-dating to installment #1", () => {
    it("clamps to the end of a shorter month instead of rolling into the next one", () => {
      // 2/3 on May 31: #1 is April 30, not May 1, so #2 stays on the statement's month.
      const writes = planImportWrites(
        userId,
        null,
        [
          installmentRow({
            date: new Date("2026-05-31"),
            installmentNumber: 2,
            installmentTotal: 3,
          }),
        ],
        newId,
      );

      expect(iso(writes.purchases[0]!.firstInstallmentDate)).toBe("2026-04-30");
      expect(writes.transactions.map((t) => iso(t.date))).toEqual([
        "2026-04-30",
        "2026-05-30",
        "2026-06-30",
      ]);
    });

    it("crosses the year boundary", () => {
      const writes = planImportWrites(
        userId,
        null,
        [
          installmentRow({
            date: new Date("2026-02-10"),
            installmentNumber: 4,
            installmentTotal: 6,
          }),
        ],
        newId,
      );

      expect(iso(writes.purchases[0]!.firstInstallmentDate)).toBe("2025-11-10");
    });
  });
});
