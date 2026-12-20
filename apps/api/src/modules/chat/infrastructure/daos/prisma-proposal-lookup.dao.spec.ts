import { PrismaProposalLookupDao } from "./prisma-proposal-lookup.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaProposalLookupDao", () => {
  let dao: PrismaProposalLookupDao;
  let db: {
    category: { findMany: jest.Mock; findFirst: jest.Mock };
    transaction: { findFirst: jest.Mock };
  };

  const userId = "user-1";
  const categoryRow = { id: "cat-1", name: "Food", type: "EXPENSE" };

  beforeEach(() => {
    db = {
      category: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      transaction: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    dao = new PrismaProposalLookupDao(new PrismaUnitOfWork(db as any));
  });

  describe("findCategoriesByName", () => {
    it("matches the name exactly but case-insensitively, among this user's categories only", async () => {
      db.category.findMany.mockResolvedValue([categoryRow]);

      await expect(dao.findCategoriesByName(userId, "food")).resolves.toEqual([categoryRow]);
      expect(db.category.findMany).toHaveBeenCalledWith({
        where: { userId, name: { equals: "food", mode: "insensitive" } },
        select: { id: true, name: true, type: true },
      });
    });

    it("narrows to the type when one is given", async () => {
      await dao.findCategoriesByName(userId, "Food", "RECEIVABLE");

      expect(db.category.findMany.mock.calls[0]![0].where).toEqual({
        userId,
        name: { equals: "Food", mode: "insensitive" },
        type: "RECEIVABLE",
      });
    });
  });

  describe("listCategoryNames", () => {
    it("lists at most `limit` of this user's category names, narrowed to the type when given", async () => {
      db.category.findMany.mockResolvedValue([{ name: "Food" }, { name: "Rent" }]);

      await expect(dao.listCategoryNames(userId, { type: "EXPENSE", limit: 40 })).resolves.toEqual([
        "Food",
        "Rent",
      ]);
      expect(db.category.findMany).toHaveBeenCalledWith({
        where: { userId, type: "EXPENSE" },
        select: { name: true },
        take: 40,
      });
    });

    it("leaves the type out of the query when none is given", async () => {
      await dao.listCategoryNames(userId, { limit: 40 });

      expect(db.category.findMany.mock.calls[0]![0].where).toEqual({ userId });
    });
  });

  describe("findCategory", () => {
    it("looks the id up scoped to the user, so a foreign id reads as missing", async () => {
      db.category.findFirst.mockResolvedValue(categoryRow);

      await expect(dao.findCategory(userId, "cat-1")).resolves.toEqual(categoryRow);
      expect(db.category.findFirst).toHaveBeenCalledWith({
        where: { id: "cat-1", userId },
        select: { id: true, name: true, type: true },
      });
    });

    it("returns null when there is no such category", async () => {
      await expect(dao.findCategory(userId, "cat-9")).resolves.toBeNull();
    });
  });

  describe("categoryExists", () => {
    it("is true when the user has a category of that type with that name, ignoring case", async () => {
      db.category.findFirst.mockResolvedValue({ id: "cat-1" });

      await expect(dao.categoryExists(userId, "food", "EXPENSE")).resolves.toBe(true);
      expect(db.category.findFirst).toHaveBeenCalledWith({
        where: { userId, name: { equals: "food", mode: "insensitive" }, type: "EXPENSE" },
        select: { id: true },
      });
    });

    it("is false when nothing matches", async () => {
      await expect(dao.categoryExists(userId, "Travel", "EXPENSE")).resolves.toBe(false);
    });
  });

  describe("findTransaction", () => {
    const raw = {
      id: "tx-1",
      title: "Coffee",
      amount: "12.50",
      date: new Date("2026-07-31T00:00:00.000Z"),
      type: "EXPENSE",
      status: "PAID",
      categoryId: "cat-1",
      installmentPurchaseId: null,
      recurringGroupId: "rg-1",
      category: { name: "Food" },
    };

    it("looks the id up scoped to the user and flattens the row, the Decimal amount as a number", async () => {
      db.transaction.findFirst.mockResolvedValue(raw);

      await expect(dao.findTransaction(userId, "tx-1")).resolves.toEqual({
        id: "tx-1",
        title: "Coffee",
        amount: 12.5,
        date: raw.date,
        type: "EXPENSE",
        status: "PAID",
        categoryId: "cat-1",
        installmentPurchaseId: null,
        recurringGroupId: "rg-1",
        categoryName: "Food",
      });
      expect(db.transaction.findFirst.mock.calls[0]![0].where).toEqual({ id: "tx-1", userId });
    });

    it("returns null when the transaction is not theirs or does not exist", async () => {
      await expect(dao.findTransaction(userId, "tx-9")).resolves.toBeNull();
    });
  });
});
