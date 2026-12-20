import { PrismaFinancialReviewDao } from "./prisma-financial-review.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaFinancialReviewDao", () => {
  let dao: PrismaFinancialReviewDao;
  let db: { transaction: { findMany: jest.Mock } };

  const userId = "user-1";
  const june = {
    start: new Date("2026-06-01T00:00:00.000Z"),
    end: new Date("2026-06-30T23:59:59.999Z"),
  };

  beforeEach(() => {
    db = { transaction: { findMany: jest.fn().mockResolvedValue([]) } };
    dao = new PrismaFinancialReviewDao(new PrismaUnitOfWork(db as any));
  });

  describe("listCommittedExpenses", () => {
    it("reads the month's EXPENSE rows of this user that belong to a purchase or to a recurring series", async () => {
      await dao.listCommittedExpenses(userId, june);

      expect(db.transaction.findMany).toHaveBeenCalledWith({
        where: {
          userId,
          type: "EXPENSE",
          date: { gte: june.start, lte: june.end },
          OR: [{ installmentPurchaseId: { not: null } }, { recurringGroupId: { not: null } }],
        },
        select: { amount: true, installmentPurchaseId: true },
      });
    });

    it("turns the Decimal amount into a number and keeps which rows are parcelas", async () => {
      db.transaction.findMany.mockResolvedValue([
        { amount: "300.00", installmentPurchaseId: "ip-1" },
        { amount: "200.50", installmentPurchaseId: null },
      ]);

      await expect(dao.listCommittedExpenses(userId, june)).resolves.toEqual([
        { amount: 300, installmentPurchaseId: "ip-1" },
        { amount: 200.5, installmentPurchaseId: null },
      ]);
    });
  });
});
