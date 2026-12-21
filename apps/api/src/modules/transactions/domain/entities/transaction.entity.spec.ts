import { TransactionEntity, TransactionProps } from "./transaction.entity";

describe("TransactionEntity", () => {
  const baseProps: TransactionProps = {
    id: "tx-1",
    userId: "user-1",
    categoryId: "cat-1",
    creditCardId: "cc-1",
    installmentPurchaseId: null,
    installmentNumber: null,
    recurringGroupId: "rg-1",
    recurrenceFrequency: null,
    tags: [],
    fundId: null,
    investmentId: null,
    investmentMovementId: null,
    fundContributionId: null,
    creditCardName: "Nubank",
    installmentIsPlanned: false,
    title: "Grocery shopping",
    description: "Weekly groceries",
    amount: 250.5,
    date: new Date("2026-05-01"),
    type: "EXPENSE" as any,
    status: "PAID" as any,
    createdAt: new Date("2026-05-01"),
    updatedAt: new Date("2026-05-01"),
  };

  it("exposes all props via getters", () => {
    const entity = new TransactionEntity(baseProps);

    expect(entity.id).toBe("tx-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.categoryId).toBe("cat-1");
    expect(entity.creditCardId).toBe("cc-1");
    expect(entity.installmentPurchaseId).toBeNull();
    expect(entity.installmentNumber).toBeNull();
    expect(entity.recurringGroupId).toBe("rg-1");
    expect(entity.fundId).toBeNull();
    expect(entity.creditCardName).toBe("Nubank");
    expect(entity.title).toBe("Grocery shopping");
    expect(entity.description).toBe("Weekly groceries");
    expect(entity.amount).toBe(250.5);
    expect(entity.date).toEqual(new Date("2026-05-01"));
    expect(entity.type).toBe("EXPENSE");
    expect(entity.status).toBe("PAID");
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new TransactionEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  it("toPlain() returns a new object (not the same reference)", () => {
    const entity = new TransactionEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).not.toBe(baseProps);
  });

  describe("leavesSeries", () => {
    it("is true when a row of a series is switched to one-time", () => {
      expect(new TransactionEntity(baseProps).leavesSeries(null)).toBe(true);
    });

    it("is false when the frequency is left alone or set", () => {
      const entity = new TransactionEntity(baseProps);
      expect(entity.leavesSeries(undefined)).toBe(false);
      expect(entity.leavesSeries("MONTHLY")).toBe(false);
    });

    it("is false for a row in no series", () => {
      expect(
        new TransactionEntity({ ...baseProps, recurringGroupId: null }).leavesSeries(null),
      ).toBe(false);
    });
  });

  describe("plannedCopy", () => {
    it("copies the row to the date as a PLANNED standalone row, whatever its status", () => {
      const date = new Date("2026-06-01");
      const copy = new TransactionEntity({
        ...baseProps,
        tags: ["home"],
        fundId: "fund-1",
        installmentPurchaseId: "inst-1",
        installmentNumber: 2,
        investmentId: "inv-1",
      }).plannedCopy(date);

      expect(copy).toEqual({
        userId: "user-1",
        categoryId: "cat-1",
        creditCardId: "cc-1",
        fundId: "fund-1",
        title: "Grocery shopping",
        description: "Weekly groceries",
        amount: 250.5,
        date,
        type: "EXPENSE",
        status: "PLANNED",
        tags: ["home"],
      });
    });
  });
});
