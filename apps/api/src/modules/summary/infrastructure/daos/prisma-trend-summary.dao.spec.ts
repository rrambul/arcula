import { PrismaTrendSummaryDao } from "./prisma-trend-summary.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaTrendSummaryDao", () => {
  let dao: PrismaTrendSummaryDao;
  let db: {
    transaction: { findMany: jest.Mock };
    investment: { findMany: jest.Mock };
    investmentMovement: { findMany: jest.Mock };
  };

  const userId = "user-1";
  const july = {
    start: new Date("2026-07-01T00:00:00.000Z"),
    end: new Date("2026-07-31T23:59:59.999Z"),
  };
  const inJuly = { gte: july.start, lte: july.end };
  const day = new Date("2026-07-15T00:00:00.000Z");

  beforeEach(() => {
    db = {
      transaction: { findMany: jest.fn().mockResolvedValue([]) },
      investment: { findMany: jest.fn().mockResolvedValue([]) },
      investmentMovement: { findMany: jest.fn().mockResolvedValue([]) },
    };
    dao = new PrismaTrendSummaryDao(new PrismaUnitOfWork(db as any));
  });

  it("leaves the transactions an investment, an aporte, a resgate or a goal deposit wrote out of income and expenses", async () => {
    await dao.listUnlinkedTransactions(userId, july);

    expect(db.transaction.findMany).toHaveBeenCalledWith({
      where: {
        userId,
        date: inJuly,
        investmentId: null,
        investmentMovementId: null,
        fundContributionId: null,
      },
      select: { date: true, type: true, amount: true, status: true },
    });
  });

  it("hands transactions back with numeric amounts", async () => {
    db.transaction.findMany.mockResolvedValue([
      { date: day, type: "EXPENSE", amount: "33.33", status: "PAID" },
    ]);

    await expect(dao.listUnlinkedTransactions(userId, july)).resolves.toEqual([
      { date: day, type: "EXPENSE", amount: 33.33, status: "PAID" },
    ]);
  });

  it("lists only the transactions an investment, a movement or a goal deposit wrote, with numeric amounts", async () => {
    db.transaction.findMany.mockResolvedValue([
      { date: day, type: "EXPENSE", amount: "5000.00" },
      { date: day, type: "RECEIVABLE", amount: "250.50" },
    ]);

    await expect(dao.listLinkedTransactions(userId, july)).resolves.toEqual([
      { date: day, type: "EXPENSE", amount: 5000 },
      { date: day, type: "RECEIVABLE", amount: 250.5 },
    ]);
    expect(db.transaction.findMany).toHaveBeenCalledWith({
      where: {
        userId,
        date: inJuly,
        OR: [
          { investmentId: { not: null } },
          { investmentMovementId: { not: null } },
          { fundContributionId: { not: null } },
        ],
      },
      select: { date: true, type: true, amount: true },
    });
  });

  it("lists every position started in the range, planned ones flagged", async () => {
    db.investment.findMany.mockResolvedValue([
      { date: day, amount: "1000.00", isPlanned: false },
      { date: day, amount: "400.00", isPlanned: true },
    ]);

    await expect(dao.listInvestmentsStarted(userId, july)).resolves.toEqual([
      { date: day, amount: 1000, isPlanned: false },
      { date: day, amount: 400, isPlanned: true },
    ]);
    expect(db.investment.findMany).toHaveBeenCalledWith({
      where: { userId, date: inJuly },
      select: { date: true, amount: true, isPlanned: true },
    });
  });

  it("lists only APORTE movements as aportes", async () => {
    db.investmentMovement.findMany.mockResolvedValue([
      { date: day, amount: "250.00", isPlanned: false },
    ]);

    await expect(dao.listAportes(userId, july)).resolves.toEqual([
      { date: day, amount: 250, isPlanned: false },
    ]);
    expect(db.investmentMovement.findMany).toHaveBeenCalledWith({
      where: { userId, type: "APORTE", date: inJuly },
      select: { date: true, amount: true, isPlanned: true },
    });
  });
});
