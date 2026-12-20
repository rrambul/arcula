import { PrismaImportPreviewDao } from "./prisma-import-preview.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaImportPreviewDao", () => {
  let dao: PrismaImportPreviewDao;
  let db: { transaction: { findMany: jest.Mock } };

  const userId = "user-1";
  const range = {
    start: new Date("2026-06-02T00:00:00.000Z"),
    end: new Date("2026-06-04T23:59:59.999Z"),
  };

  beforeEach(() => {
    db = { transaction: { findMany: jest.fn().mockResolvedValue([]) } };
    dao = new PrismaImportPreviewDao(new PrismaUnitOfWork(db as any));
  });

  it("reads this user's transactions for the whole range, both bounds inclusive, and nothing else", async () => {
    await dao.listTransactionsInRange(userId, range);

    expect(db.transaction.findMany).toHaveBeenCalledWith({
      where: { userId, date: { gte: range.start, lte: range.end } },
      select: { date: true, amount: true, title: true },
    });
    // No type/status narrowing: a row already in the ledger is a duplicate whatever its state.
    const [arg] = db.transaction.findMany.mock.calls[0]!;
    expect(Object.keys(arg.where).sort()).toEqual(["date", "userId"]);
  });

  it("returns the date, title and the Decimal amount as a number", async () => {
    const date = new Date("2026-06-02T00:00:00.000Z");
    db.transaction.findMany.mockResolvedValue([{ date, amount: "23.90", title: "UBER TRIP" }]);

    await expect(dao.listTransactionsInRange(userId, range)).resolves.toEqual([
      { date, amount: 23.9, title: "UBER TRIP" },
    ]);
  });
});
