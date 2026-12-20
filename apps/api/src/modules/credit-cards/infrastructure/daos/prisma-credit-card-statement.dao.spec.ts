import { PrismaCreditCardStatementDao } from "./prisma-credit-card-statement.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaCreditCardStatementDao", () => {
  let dao: PrismaCreditCardStatementDao;
  let db: { transaction: { groupBy: jest.Mock } };

  const userId = "user-1";
  const nubank = {
    creditCardId: "card-nu",
    start: new Date("2026-05-06T00:00:00.000Z"),
    end: new Date("2026-06-05T23:59:59.999Z"),
  };
  const inter = {
    creditCardId: "card-inter",
    start: new Date("2026-05-26T00:00:00.000Z"),
    end: new Date("2026-06-25T23:59:59.999Z"),
  };

  beforeEach(() => {
    db = { transaction: { groupBy: jest.fn().mockResolvedValue([]) } };
    dao = new PrismaCreditCardStatementDao(new PrismaUnitOfWork(db as any));
  });

  describe("sumStatementExpenses", () => {
    it("sums this user's expenses per card and status, each card in its own window", async () => {
      await dao.sumStatementExpenses(userId, [nubank, inter]);

      expect(db.transaction.groupBy).toHaveBeenCalledWith({
        by: ["creditCardId", "status"],
        where: {
          userId,
          type: "EXPENSE",
          OR: [
            { creditCardId: "card-nu", date: { gte: nubank.start, lte: nubank.end } },
            { creditCardId: "card-inter", date: { gte: inter.start, lte: inter.end } },
          ],
        },
        _sum: { amount: true },
      });
    });

    it("turns the Decimal sums into numbers, an empty sum into 0", async () => {
      db.transaction.groupBy.mockResolvedValue([
        { creditCardId: "card-nu", status: "PAID", _sum: { amount: "300.50" } },
        { creditCardId: "card-nu", status: "PLANNED", _sum: { amount: "99.90" } },
        { creditCardId: "card-inter", status: "OVERDUE", _sum: { amount: null } },
      ]);

      await expect(dao.sumStatementExpenses(userId, [nubank, inter])).resolves.toEqual([
        { creditCardId: "card-nu", status: "PAID", total: 300.5 },
        { creditCardId: "card-nu", status: "PLANNED", total: 99.9 },
        { creditCardId: "card-inter", status: "OVERDUE", total: 0 },
      ]);
    });

    it("leaves out a group without a card, which the filter should never return", async () => {
      db.transaction.groupBy.mockResolvedValue([
        { creditCardId: null, status: "PAID", _sum: { amount: 10 } },
      ]);

      await expect(dao.sumStatementExpenses(userId, [nubank])).resolves.toEqual([]);
    });

    it("reads nothing when there is no window", async () => {
      await expect(dao.sumStatementExpenses(userId, [])).resolves.toEqual([]);
      // An empty OR would match no row in Prisma, but there is no reason to ask.
      expect(db.transaction.groupBy).not.toHaveBeenCalled();
    });
  });

  describe("sumUnpaidExpenses", () => {
    it("sums every unpaid expense on a card per card, any date", async () => {
      db.transaction.groupBy.mockResolvedValue([
        { creditCardId: "card-nu", _sum: { amount: "1200.00" } },
        { creditCardId: null, _sum: { amount: "5.00" } },
      ]);

      await expect(dao.sumUnpaidExpenses(userId)).resolves.toEqual([
        { creditCardId: "card-nu", total: 1200 },
      ]);
      expect(db.transaction.groupBy).toHaveBeenCalledWith({
        by: ["creditCardId"],
        where: {
          userId,
          type: "EXPENSE",
          status: { in: ["PLANNED", "OVERDUE"] },
          creditCardId: { not: null },
        },
        _sum: { amount: true },
      });
    });
  });

  describe("sumUnpaidPlannedPurchaseExpenses", () => {
    it("sums only the unpaid parcelas of planned installment purchases, per card", async () => {
      db.transaction.groupBy.mockResolvedValue([
        { creditCardId: "card-nu", _sum: { amount: "400.00" } },
        { creditCardId: "card-inter", _sum: { amount: null } },
      ]);

      await expect(dao.sumUnpaidPlannedPurchaseExpenses(userId)).resolves.toEqual([
        { creditCardId: "card-nu", total: 400 },
        { creditCardId: "card-inter", total: 0 },
      ]);
      expect(db.transaction.groupBy).toHaveBeenCalledWith({
        by: ["creditCardId"],
        where: {
          userId,
          type: "EXPENSE",
          status: { in: ["PLANNED", "OVERDUE"] },
          creditCardId: { not: null },
          installmentPurchase: { is: { isPlanned: true } },
        },
        _sum: { amount: true },
      });
    });
  });
});
