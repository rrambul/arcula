import { PrismaAnomalyDao } from "./prisma-anomaly.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaAnomalyDao", () => {
  let dao: PrismaAnomalyDao;
  let db: { transaction: { findMany: jest.Mock } };

  const userId = "user-1";
  const june = {
    start: new Date("2026-06-01T00:00:00.000Z"),
    end: new Date("2026-06-30T23:59:59.999Z"),
  };

  beforeEach(() => {
    db = { transaction: { findMany: jest.fn().mockResolvedValue([]) } };
    dao = new PrismaAnomalyDao(new PrismaUnitOfWork(db as any));
  });

  describe("listMonthExpenses", () => {
    it("reads this user's expenses for the whole month, both bounds inclusive", async () => {
      await dao.listMonthExpenses(userId, june);

      expect(db.transaction.findMany).toHaveBeenCalledWith({
        where: { userId, type: "EXPENSE", date: { gte: june.start, lte: june.end } },
        select: {
          id: true,
          title: true,
          amount: true,
          categoryId: true,
          category: { select: { name: true } },
        },
      });
    });

    it("flattens the category name and turns the Decimal amount into a number", async () => {
      db.transaction.findMany.mockResolvedValue([
        {
          id: "t1",
          title: "Spotify",
          amount: "19.90",
          categoryId: "c1",
          category: { name: "Subscriptions" },
        },
      ]);

      await expect(dao.listMonthExpenses(userId, june)).resolves.toEqual([
        {
          id: "t1",
          title: "Spotify",
          amount: 19.9,
          categoryId: "c1",
          categoryName: "Subscriptions",
        },
      ]);
    });
  });

  describe("listPriorExpenses", () => {
    const window = { start: new Date("2026-03-01T00:00:00.000Z"), before: june.start };

    it("stops the history exactly where the month starts (exclusive upper bound)", async () => {
      await dao.listPriorExpenses(userId, window);

      expect(db.transaction.findMany).toHaveBeenCalledWith({
        where: { userId, type: "EXPENSE", date: { gte: window.start, lt: window.before } },
        select: { amount: true, categoryId: true },
      });
    });

    it("returns only the amount and category id, the Decimal already a number", async () => {
      db.transaction.findMany.mockResolvedValue([
        { amount: "100.00", categoryId: "c1" },
        { amount: "45.50", categoryId: "c2" },
      ]);

      await expect(dao.listPriorExpenses(userId, window)).resolves.toEqual([
        { amount: 100, categoryId: "c1" },
        { amount: 45.5, categoryId: "c2" },
      ]);
    });
  });
});
