import {
  UNLINKED_TRANSACTION_WHERE,
  isLinkedTransaction,
  sumGoalDepositsInRange,
  sumInvestedInRange,
} from "./linked-rows";

describe("linked rows", () => {
  const start = new Date("2026-09-01T00:00:00.000Z");
  const end = new Date("2026-09-30T23:59:59.999Z");

  it("filters out every kind of link, and not money spent from a goal", () => {
    expect(UNLINKED_TRANSACTION_WHERE).toEqual({
      investmentId: null,
      investmentMovementId: null,
      fundContributionId: null,
    });
    expect(UNLINKED_TRANSACTION_WHERE).not.toHaveProperty("fundId");
  });

  it("tells a linked transaction from an ordinary one", () => {
    expect(isLinkedTransaction({ investmentId: "i" })).toBe(true);
    expect(isLinkedTransaction({ investmentMovementId: "m" })).toBe(true);
    expect(isLinkedTransaction({ fundContributionId: "f" })).toBe(true);
    expect(
      isLinkedTransaction({
        investmentId: null,
        investmentMovementId: null,
        fundContributionId: null,
      }),
    ).toBe(false);
    expect(isLinkedTransaction({})).toBe(false);
  });

  it("sums new positions and aportes, planned left out", async () => {
    const db = {
      investment: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 1000 } }) },
      investmentMovement: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 250.5 } }) },
    };

    const total = await sumInvestedInRange(db as any, "u1", start, end);

    expect(total).toBe(1250.5);
    expect(db.investment.aggregate).toHaveBeenCalledWith({
      where: { userId: "u1", isPlanned: false, parentId: null, date: { gte: start, lte: end } },
      _sum: { amount: true },
    });
    expect(db.investmentMovement.aggregate).toHaveBeenCalledWith({
      where: { userId: "u1", type: "APORTE", isPlanned: false, date: { gte: start, lte: end } },
      _sum: { amount: true },
    });
  });

  it("reads an empty month as zero", async () => {
    const empty = jest.fn().mockResolvedValue({ _sum: { amount: null } });
    const db = {
      investment: { aggregate: empty },
      investmentMovement: { aggregate: empty },
      fund: { aggregate: empty },
    };

    expect(await sumInvestedInRange(db as any, "u1", start, end)).toBe(0);
    expect(await sumGoalDepositsInRange(db as any, "u1", start, end)).toBe(0);
  });

  it("sums goal opening amounts and deposits, planned left out", async () => {
    const db = { fund: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 600 } }) } };

    const total = await sumGoalDepositsInRange(db as any, "u1", start, end);

    expect(total).toBe(600);
    expect(db.fund.aggregate).toHaveBeenCalledWith({
      where: { userId: "u1", isPlanned: false, date: { gte: start, lte: end } },
      _sum: { amount: true },
    });
  });
});
