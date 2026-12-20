import { PrismaChatReadDao } from "./prisma-chat-read.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaChatReadDao", () => {
  let dao: PrismaChatReadDao;
  let db: {
    transaction: { aggregate: jest.Mock; findMany: jest.Mock };
    category: { findMany: jest.Mock };
    purchaseWishlistItem: { findMany: jest.Mock };
  };

  const userId = "user-1";
  const range = {
    start: new Date("2026-01-01T00:00:00.000Z"),
    end: new Date("2026-03-31T23:59:59.999Z"),
  };
  const inRange = { gte: range.start, lte: range.end };
  const baseFilters = { range, sort: "date_desc" as const, take: 20 };

  beforeEach(() => {
    db = {
      transaction: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null }, _count: 0 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      category: { findMany: jest.fn().mockResolvedValue([]) },
      purchaseWishlistItem: { findMany: jest.fn().mockResolvedValue([]) },
    };
    dao = new PrismaChatReadDao(new PrismaUnitOfWork(db as any));
  });

  describe("queryTransactions", () => {
    it("scopes to the user's transactions in the range and nothing else by default", async () => {
      await dao.queryTransactions(userId, baseFilters);

      expect(db.transaction.findMany.mock.calls[0]![0].where).toEqual({ userId, date: inRange });
    });

    it("sorts by amount or by date, biggest or newest first, and returns at most `take` rows", async () => {
      await dao.queryTransactions(userId, { ...baseFilters, sort: "amount_desc", take: 50 });
      expect(db.transaction.findMany.mock.calls[0]![0]).toMatchObject({
        orderBy: { amount: "desc" },
        take: 50,
      });

      await dao.queryTransactions(userId, baseFilters);
      expect(db.transaction.findMany.mock.calls[1]![0]).toMatchObject({
        orderBy: { date: "desc" },
        take: 20,
      });
    });

    it("narrows by type, category name and title, case-insensitively, on both the total and the rows", async () => {
      await dao.queryTransactions(userId, {
        ...baseFilters,
        type: "EXPENSE",
        categoryName: "food",
        search: "uber",
      });

      const expected = {
        userId,
        date: inRange,
        type: "EXPENSE",
        category: { name: { contains: "food", mode: "insensitive" } },
        title: { contains: "uber", mode: "insensitive" },
      };
      expect(db.transaction.aggregate).toHaveBeenCalledWith({
        where: expected,
        _sum: { amount: true },
        _count: true,
      });
      // The rows must carry the same filter as the total, or the two disagree.
      expect(db.transaction.findMany.mock.calls[0]![0].where).toEqual(expected);
    });

    it("returns the count and total over every match, and the rows with numbers and the category name flattened", async () => {
      db.transaction.aggregate.mockResolvedValue({ _sum: { amount: "250.00" }, _count: 2 });
      db.transaction.findMany.mockResolvedValue([
        {
          id: "t1",
          title: "Uber",
          amount: "50.00",
          date: new Date("2026-02-10T00:00:00.000Z"),
          type: "EXPENSE",
          status: "PAID",
          category: { name: "Transport" },
        },
      ]);

      await expect(dao.queryTransactions(userId, baseFilters)).resolves.toEqual({
        count: 2,
        totalAmount: 250,
        rows: [
          {
            id: "t1",
            title: "Uber",
            amount: 50,
            date: new Date("2026-02-10T00:00:00.000Z"),
            type: "EXPENSE",
            status: "PAID",
            categoryName: "Transport",
          },
        ],
      });
    });

    it("turns an empty total into 0", async () => {
      await expect(dao.queryTransactions(userId, baseFilters)).resolves.toEqual({
        count: 0,
        totalAmount: 0,
        rows: [],
      });
    });
  });

  describe("listCategories", () => {
    it("reads this user's categories as id, name and type", async () => {
      db.category.findMany.mockResolvedValue([{ id: "c1", name: "Food", type: "EXPENSE" }]);

      await expect(dao.listCategories(userId)).resolves.toEqual([
        { id: "c1", name: "Food", type: "EXPENSE" },
      ]);
      expect(db.category.findMany).toHaveBeenCalledWith({
        where: { userId },
        select: { id: true, name: true, type: true },
      });
    });
  });

  describe("listWishlistItems", () => {
    it("leaves purchased items out by default, in this user's display order", async () => {
      await dao.listWishlistItems(userId, { includePurchased: false });

      expect(db.purchaseWishlistItem.findMany.mock.calls[0]![0]).toMatchObject({
        where: { userId, purchased: false },
        orderBy: { position: "asc" },
      });
    });

    it("includes purchased items and narrows by term when asked", async () => {
      await dao.listWishlistItems(userId, { includePurchased: true, category: "SHORT_TERM" });

      expect(db.purchaseWishlistItem.findMany.mock.calls[0]![0].where).toEqual({
        userId,
        category: "SHORT_TERM",
      });
    });

    it("turns the Decimal price into a number", async () => {
      db.purchaseWishlistItem.findMany.mockResolvedValue([
        {
          title: "PS5",
          description: "console",
          price: "4000.00",
          plannedDate: new Date("2026-12-01T00:00:00.000Z"),
          category: "LONG_TERM",
          paymentMethod: "CREDIT_CARD",
          installments: 10,
          purchased: false,
        },
      ]);

      await expect(dao.listWishlistItems(userId, { includePurchased: false })).resolves.toEqual([
        {
          title: "PS5",
          description: "console",
          price: 4000,
          plannedDate: new Date("2026-12-01T00:00:00.000Z"),
          category: "LONG_TERM",
          paymentMethod: "CREDIT_CARD",
          installments: 10,
          purchased: false,
        },
      ]);
    });
  });
});
