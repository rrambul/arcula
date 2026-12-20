import { PrismaMonthlyAllowanceDao } from "./prisma-monthly-allowance.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaMonthlyAllowanceDao", () => {
  let dao: PrismaMonthlyAllowanceDao;
  let db: {
    transaction: { findMany: jest.Mock };
    budgetGroup: { findMany: jest.Mock };
    budgetGroupMonthlyTarget: { findMany: jest.Mock };
    investment: { aggregate: jest.Mock };
    investmentMovement: { aggregate: jest.Mock };
    fund: { findMany: jest.Mock; aggregate: jest.Mock };
  };

  const userId = "user-1";
  const september = {
    start: new Date("2026-09-01T00:00:00.000Z"),
    end: new Date("2026-09-30T23:59:59.999Z"),
  };
  const inSeptember = { gte: september.start, lte: september.end };

  beforeEach(() => {
    db = {
      transaction: { findMany: jest.fn().mockResolvedValue([]) },
      budgetGroup: { findMany: jest.fn().mockResolvedValue([]) },
      budgetGroupMonthlyTarget: { findMany: jest.fn().mockResolvedValue([]) },
      investment: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }) },
      investmentMovement: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }) },
      fund: {
        findMany: jest.fn().mockResolvedValue([]),
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
    };
    dao = new PrismaMonthlyAllowanceDao(new PrismaUnitOfWork(db as any));
  });

  describe("listReservingBudgetGroups", () => {
    it("selects the share-of-income and stretch columns of the budgets that reserve money", async () => {
      await dao.listReservingBudgetGroups(userId);

      expect(db.budgetGroup.findMany).toHaveBeenCalledWith({
        where: { userId, sourceType: { in: ["INVESTMENTS", "FUND_DEPOSITS"] } },
        select: {
          id: true,
          monthlyTarget: true,
          incomePct: true,
          stretchTarget: true,
          sourceType: true,
        },
      });
    });

    it("turns the Decimal columns into numbers, keeping null where nothing is set", async () => {
      db.budgetGroup.findMany.mockResolvedValue([
        {
          id: "bg1",
          monthlyTarget: "1500.00",
          incomePct: "20.00",
          stretchTarget: null,
          sourceType: "INVESTMENTS",
        },
        {
          id: "bg2",
          monthlyTarget: "500.00",
          incomePct: null,
          stretchTarget: "999.00",
          sourceType: "FUND_DEPOSITS",
        },
      ]);

      await expect(dao.listReservingBudgetGroups(userId)).resolves.toEqual([
        {
          id: "bg1",
          monthlyTarget: 1500,
          incomePct: 20,
          stretchTarget: null,
          sourceType: "INVESTMENTS",
        },
        {
          id: "bg2",
          monthlyTarget: 500,
          incomePct: null,
          stretchTarget: 999,
          sourceType: "FUND_DEPOSITS",
        },
      ]);
    });
  });

  describe("listGoalsWithDeadline", () => {
    it("reads only parent goals that have both a target and a deadline, with their contributions", async () => {
      await dao.listGoalsWithDeadline(userId);

      expect(db.fund.findMany).toHaveBeenCalledWith({
        where: { userId, parentId: null, targetAmount: { not: null }, deadline: { not: null } },
        select: {
          id: true,
          name: true,
          amount: true,
          targetAmount: true,
          deadline: true,
          contributions: { select: { amount: true, isPlanned: true } },
        },
      });
    });

    it("hands the goal and its contributions back with numeric amounts", async () => {
      const deadline = new Date(Date.UTC(2027, 2, 1));
      db.fund.findMany.mockResolvedValue([
        {
          id: "f1",
          name: "Eurotrip",
          amount: "2000.00",
          targetAmount: "20000.00",
          deadline,
          contributions: [
            { amount: "1000.00", isPlanned: false },
            { amount: "5000.00", isPlanned: true },
          ],
        },
      ]);

      await expect(dao.listGoalsWithDeadline(userId)).resolves.toEqual([
        {
          id: "f1",
          name: "Eurotrip",
          amount: 2000,
          targetAmount: 20000,
          deadline,
          contributions: [
            { amount: 1000, isPlanned: false },
            { amount: 5000, isPlanned: true },
          ],
        },
      ]);
    });
  });

  describe("listMonthlyTargetOverrides", () => {
    it("reads the overrides of every asked month in one query", async () => {
      db.budgetGroupMonthlyTarget.findMany.mockResolvedValue([
        { budgetGroupId: "bg1", month: "2026-10", amount: "5000.00" },
      ]);

      await expect(dao.listMonthlyTargetOverrides(userId, ["2026-09", "2026-10"])).resolves.toEqual(
        [{ budgetGroupId: "bg1", month: "2026-10", amount: 5000 }],
      );
      expect(db.budgetGroupMonthlyTarget.findMany).toHaveBeenCalledWith({
        where: { userId, month: { in: ["2026-09", "2026-10"] } },
        select: { budgetGroupId: true, month: true, amount: true },
      });
    });
  });

  describe("listUnlinkedTransactions", () => {
    it("asks the database for the month's transactions without the ones an investment or a goal wrote", async () => {
      await dao.listUnlinkedTransactions(userId, september);

      const [arg] = db.transaction.findMany.mock.calls[0]!;
      expect(arg.where).toEqual({
        userId,
        date: inSeptember,
        investmentId: null,
        investmentMovementId: null,
        fundContributionId: null,
      });
      expect(arg.select).toEqual({
        type: true,
        amount: true,
        status: true,
        installmentPurchaseId: true,
        recurringGroupId: true,
        fundId: true,
        creditCardId: true,
      });
    });

    it("keeps every link the buckets need and turns the amount into a number", async () => {
      db.transaction.findMany.mockResolvedValue([
        {
          type: "EXPENSE",
          amount: "1700.00",
          status: "PLANNED",
          installmentPurchaseId: "ip1",
          recurringGroupId: null,
          fundId: null,
          creditCardId: "cc1",
        },
      ]);

      await expect(dao.listUnlinkedTransactions(userId, september)).resolves.toEqual([
        {
          type: "EXPENSE",
          amount: 1700,
          status: "PLANNED",
          installmentPurchaseId: "ip1",
          recurringGroupId: null,
          fundId: null,
          creditCardId: "cc1",
        },
      ]);
    });
  });

  describe("sumInvested", () => {
    it("adds new positions and aportes made in the month, planned rows left out", async () => {
      db.investment.aggregate.mockResolvedValue({ _sum: { amount: 2000 } });
      db.investmentMovement.aggregate.mockResolvedValue({ _sum: { amount: 500 } });

      await expect(dao.sumInvested(userId, september)).resolves.toBe(2500);

      expect(db.investment.aggregate.mock.calls[0]![0].where).toMatchObject({
        userId,
        isPlanned: false,
        parentId: null,
        date: inSeptember,
      });
      expect(db.investmentMovement.aggregate.mock.calls[0]![0].where).toMatchObject({
        userId,
        type: "APORTE",
        isPlanned: false,
        date: inSeptember,
      });
    });
  });

  describe("sumGoalDeposits", () => {
    it("sums goal deposits from the month's non-planned goal rows", async () => {
      db.fund.aggregate.mockResolvedValue({ _sum: { amount: 400 } });

      await expect(dao.sumGoalDeposits(userId, september)).resolves.toBe(400);

      const [arg] = db.fund.aggregate.mock.calls[0]!;
      expect(arg.where).toMatchObject({ userId, isPlanned: false, date: inSeptember });
      expect(arg._sum).toEqual({ amount: true });
    });

    it("turns an empty sum into 0", async () => {
      await expect(dao.sumGoalDeposits(userId, september)).resolves.toBe(0);
    });
  });
});
