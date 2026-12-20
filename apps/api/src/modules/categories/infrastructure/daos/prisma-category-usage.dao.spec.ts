import { PrismaCategoryUsageDao } from "./prisma-category-usage.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaCategoryUsageDao", () => {
  let dao: PrismaCategoryUsageDao;
  let db: { transaction: { groupBy: jest.Mock; count: jest.Mock } };

  beforeEach(() => {
    db = { transaction: { groupBy: jest.fn(), count: jest.fn() } };
    dao = new PrismaCategoryUsageDao(new PrismaUnitOfWork(db as any));
  });

  it("counts the user's transactions per category", async () => {
    db.transaction.groupBy.mockResolvedValue([
      { categoryId: "cat-1", _count: { _all: 23 } },
      { categoryId: "cat-2", _count: { _all: 1 } },
    ]);

    await expect(dao.countByCategory("user-1")).resolves.toEqual([
      { categoryId: "cat-1", transactionCount: 23 },
      { categoryId: "cat-2", transactionCount: 1 },
    ]);
    expect(db.transaction.groupBy).toHaveBeenCalledWith({
      by: ["categoryId"],
      where: { userId: "user-1" },
      _count: { _all: true },
    });
  });

  it("counts one category's transactions, scoped to the user", async () => {
    db.transaction.count.mockResolvedValue(4);

    await expect(dao.countForCategory("cat-1", "user-1")).resolves.toBe(4);
    expect(db.transaction.count).toHaveBeenCalledWith({
      where: { categoryId: "cat-1", userId: "user-1" },
    });
  });
});
