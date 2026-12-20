import { PrismaIncomeCommitmentDao } from "./prisma-income-commitment.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaIncomeCommitmentDao", () => {
  let dao: PrismaIncomeCommitmentDao;
  let db: {
    transaction: { findMany: jest.Mock; groupBy: jest.Mock };
    installmentPurchase: { findMany: jest.Mock };
  };

  const userId = "user-1";
  const june = {
    start: new Date("2026-06-01T00:00:00.000Z"),
    end: new Date("2026-06-30T23:59:59.999Z"),
  };
  const horizon = {
    start: new Date("2026-06-01T00:00:00.000Z"),
    end: new Date("2026-07-31T23:59:59.999Z"),
  };

  beforeEach(() => {
    db = {
      transaction: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      installmentPurchase: { findMany: jest.fn().mockResolvedValue([]) },
    };
    dao = new PrismaIncomeCommitmentDao(new PrismaUnitOfWork(db as any));
  });

  describe("listTransactions", () => {
    it("reads the range's transactions of this user, income and expense alike, with the links that make a commitment", async () => {
      await dao.listTransactions(userId, june);

      expect(db.transaction.findMany).toHaveBeenCalledWith({
        where: { userId, date: { gte: june.start, lte: june.end } },
        select: {
          date: true,
          type: true,
          amount: true,
          installmentPurchaseId: true,
          recurringGroupId: true,
        },
      });
    });

    it("turns the Decimal amount into a number and keeps the date and links", async () => {
      const day = new Date("2026-06-10T00:00:00.000Z");
      db.transaction.findMany.mockResolvedValue([
        {
          date: day,
          type: "RECEIVABLE",
          amount: "5000.00",
          installmentPurchaseId: null,
          recurringGroupId: null,
        },
        {
          date: day,
          type: "EXPENSE",
          amount: "1000.50",
          installmentPurchaseId: "ip1",
          recurringGroupId: null,
        },
        {
          date: day,
          type: "EXPENSE",
          amount: "150.00",
          installmentPurchaseId: null,
          recurringGroupId: "rg1",
        },
      ]);

      await expect(dao.listTransactions(userId, june)).resolves.toEqual([
        {
          date: day,
          type: "RECEIVABLE",
          amount: 5000,
          installmentPurchaseId: null,
          recurringGroupId: null,
        },
        {
          date: day,
          type: "EXPENSE",
          amount: 1000.5,
          installmentPurchaseId: "ip1",
          recurringGroupId: null,
        },
        {
          date: day,
          type: "EXPENSE",
          amount: 150,
          installmentPurchaseId: null,
          recurringGroupId: "rg1",
        },
      ]);
    });
  });

  describe("listInstallmentBreakdown", () => {
    it("groups the horizon's EXPENSE parcelas by purchase, then looks the titles up by id", async () => {
      db.transaction.groupBy.mockResolvedValue([
        { installmentPurchaseId: "ip-sofa", _sum: { amount: 900 }, _count: 3 },
        { installmentPurchaseId: "ip-car", _sum: { amount: 2400 }, _count: 6 },
        { installmentPurchaseId: "ip-tv", _sum: { amount: 1500 }, _count: 2 },
      ]);

      await dao.listInstallmentBreakdown(userId, horizon);

      // the breakdown covers the whole horizon, not just the first month
      expect(db.transaction.groupBy).toHaveBeenCalledWith({
        by: ["installmentPurchaseId"],
        where: {
          userId,
          type: "EXPENSE",
          installmentPurchaseId: { not: null },
          date: { gte: horizon.start, lte: horizon.end },
        },
        _sum: { amount: true },
        _count: true,
      });
      expect(db.installmentPurchase.findMany).toHaveBeenCalledWith({
        where: { id: { in: ["ip-sofa", "ip-car", "ip-tv"] }, userId },
        select: { id: true, title: true },
      });
    });

    it("hands each group back in the database's order with its title, count and numeric total", async () => {
      db.transaction.groupBy.mockResolvedValue([
        { installmentPurchaseId: "ip-sofa", _sum: { amount: "900.00" }, _count: 3 },
        { installmentPurchaseId: "ip-car", _sum: { amount: "2400.00" }, _count: 6 },
      ]);
      db.installmentPurchase.findMany.mockResolvedValue([
        { id: "ip-car", title: "Car" },
        { id: "ip-sofa", title: "Sofa" },
      ]);

      await expect(dao.listInstallmentBreakdown(userId, horizon)).resolves.toEqual([
        { installmentPurchaseId: "ip-sofa", title: "Sofa", count: 3, total: 900 },
        { installmentPurchaseId: "ip-car", title: "Car", count: 6, total: 2400 },
      ]);
    });

    it("gives a null title to a purchase that could not be resolved and 0 to an empty sum", async () => {
      db.transaction.groupBy.mockResolvedValue([
        { installmentPurchaseId: "ip-gone", _sum: { amount: null }, _count: 1 },
        { installmentPurchaseId: "ip-tv", _sum: { amount: 1500 }, _count: 2 },
      ]);
      db.installmentPurchase.findMany.mockResolvedValue([{ id: "ip-tv", title: "TV" }]);

      await expect(dao.listInstallmentBreakdown(userId, horizon)).resolves.toEqual([
        { installmentPurchaseId: "ip-gone", title: null, count: 1, total: 0 },
        { installmentPurchaseId: "ip-tv", title: "TV", count: 2, total: 1500 },
      ]);
    });

    it("looks no purchase up when there are no installment groups", async () => {
      await expect(dao.listInstallmentBreakdown(userId, horizon)).resolves.toEqual([]);

      // no purchase lookup when there are no installment groups
      expect(db.installmentPurchase.findMany).not.toHaveBeenCalled();
    });

    it("leaves out a group without a purchase id, which the filter should never return", async () => {
      db.transaction.groupBy.mockResolvedValue([
        { installmentPurchaseId: null, _sum: { amount: 50 }, _count: 1 },
        { installmentPurchaseId: "ip-tv", _sum: { amount: 1500 }, _count: 2 },
      ]);
      db.installmentPurchase.findMany.mockResolvedValue([{ id: "ip-tv", title: "TV" }]);

      await expect(dao.listInstallmentBreakdown(userId, horizon)).resolves.toEqual([
        { installmentPurchaseId: "ip-tv", title: "TV", count: 2, total: 1500 },
      ]);
      expect(db.installmentPurchase.findMany.mock.calls[0]![0].where.id).toEqual({ in: ["ip-tv"] });
    });
  });
});
