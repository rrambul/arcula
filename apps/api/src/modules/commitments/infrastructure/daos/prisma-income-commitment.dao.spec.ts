import { PrismaIncomeCommitmentDao } from "./prisma-income-commitment.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaIncomeCommitmentDao", () => {
  let dao: PrismaIncomeCommitmentDao;
  let db: {
    transaction: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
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
      transaction: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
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
    it("groups the horizon's EXPENSE parcelas of this user by purchase, with the title, in one query", async () => {
      await dao.listInstallmentBreakdown(userId, horizon);

      expect(db.$queryRaw).toHaveBeenCalledTimes(1);
      const [strings, ...values] = db.$queryRaw.mock.calls[0]! as [
        TemplateStringsArray,
        ...unknown[],
      ];
      const sql = strings.join("?");
      // the breakdown covers the whole horizon, not just the first month
      expect(values).toEqual([userId, userId, "2026-06-01", "2026-07-31"]);
      expect(sql).toContain(`t."type" = 'EXPENSE'`);
      expect(sql).toContain('t."installment_purchase_id" IS NOT NULL');
      expect(sql).toContain('LEFT JOIN "installment_purchases" ip');
      expect(sql).toContain('GROUP BY t."installment_purchase_id", ip."title"');
    });

    it("hands each group back in the database's order with its title, count and numeric total", async () => {
      db.$queryRaw.mockResolvedValue([
        { installment_purchase_id: "ip-sofa", title: "Sofa", count: 3, total: "900.00" },
        { installment_purchase_id: "ip-gone", title: null, count: 1, total: "300.00" },
      ]);

      await expect(dao.listInstallmentBreakdown(userId, horizon)).resolves.toEqual([
        { installmentPurchaseId: "ip-sofa", title: "Sofa", count: 3, total: 900 },
        { installmentPurchaseId: "ip-gone", title: null, count: 1, total: 300 },
      ]);
    });
  });
});
