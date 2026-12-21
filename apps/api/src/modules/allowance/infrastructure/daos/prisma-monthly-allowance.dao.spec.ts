import { PrismaMonthlyAllowanceDao } from "./prisma-monthly-allowance.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaMonthlyAllowanceDao", () => {
  let dao: PrismaMonthlyAllowanceDao;
  let db: {
    transaction: { findMany: jest.Mock };
    budgetGroup: { findMany: jest.Mock };
    budgetGroupMonthlyTarget: { findMany: jest.Mock };
    investment: { groupBy: jest.Mock };
    investmentMovement: { groupBy: jest.Mock };
    fund: { findMany: jest.Mock; groupBy: jest.Mock };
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
      investment: { groupBy: jest.fn().mockResolvedValue([]) },
      investmentMovement: { groupBy: jest.fn().mockResolvedValue([]) },
      fund: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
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
    const october = {
      start: new Date("2026-10-01T00:00:00.000Z"),
      end: new Date("2026-10-31T23:59:59.999Z"),
    };

    it("asks for every month's transactions in one query, without the ones an investment or a goal wrote", async () => {
      await dao.listUnlinkedTransactions(userId, [september, october]);

      expect(db.transaction.findMany).toHaveBeenCalledTimes(1);
      const [arg] = db.transaction.findMany.mock.calls[0]!;
      expect(arg.where).toEqual({
        userId,
        OR: [{ date: inSeptember }, { date: { gte: october.start, lte: october.end } }],
        investmentId: null,
        investmentMovementId: null,
        fundContributionId: null,
      });
      expect(arg.select).toEqual({
        date: true,
        type: true,
        amount: true,
        status: true,
        installmentPurchaseId: true,
        recurringGroupId: true,
        fundId: true,
        creditCardId: true,
      });
    });

    it("keeps the date and every link the buckets need and turns the amount into a number", async () => {
      const date = new Date("2026-09-30T00:00:00.000Z");
      db.transaction.findMany.mockResolvedValue([
        {
          date,
          type: "EXPENSE",
          amount: "1700.00",
          status: "PLANNED",
          installmentPurchaseId: "ip1",
          recurringGroupId: null,
          fundId: null,
          creditCardId: "cc1",
        },
      ]);

      await expect(dao.listUnlinkedTransactions(userId, [september])).resolves.toEqual([
        {
          date,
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

    it("asks nothing for no months", async () => {
      await expect(dao.listUnlinkedTransactions(userId, [])).resolves.toEqual([]);
      expect(db.transaction.findMany).not.toHaveBeenCalled();
    });
  });

  describe("sumInvestedByMonth", () => {
    it("adds new positions and aportes per month, planned rows left out", async () => {
      db.investment.groupBy.mockResolvedValue([
        { date: new Date("2026-09-03T00:00:00.000Z"), _sum: { amount: "2000.00" } },
      ]);
      db.investmentMovement.groupBy.mockResolvedValue([
        { date: new Date("2026-09-30T00:00:00.000Z"), _sum: { amount: "500.00" } },
      ]);

      await expect(dao.sumInvestedByMonth(userId, [september])).resolves.toEqual([
        { month: "2026-09", amount: 2500 },
      ]);

      expect(db.investment.groupBy.mock.calls[0]![0].where).toMatchObject({
        userId,
        isPlanned: false,
        parentId: null,
        OR: [{ date: inSeptember }],
      });
      expect(db.investmentMovement.groupBy.mock.calls[0]![0].where).toMatchObject({
        userId,
        type: "APORTE",
        isPlanned: false,
        OR: [{ date: inSeptember }],
      });
    });
  });

  describe("sumGoalDepositsByMonth", () => {
    it("sums goal deposits per month from the non-planned goal rows", async () => {
      db.fund.groupBy.mockResolvedValue([
        { date: new Date("2026-09-10T00:00:00.000Z"), _sum: { amount: "400.00" } },
      ]);

      await expect(dao.sumGoalDepositsByMonth(userId, [september])).resolves.toEqual([
        { month: "2026-09", amount: 400 },
      ]);

      const [arg] = db.fund.groupBy.mock.calls[0]!;
      expect(arg.where).toMatchObject({ userId, isPlanned: false, OR: [{ date: inSeptember }] });
      expect(arg._sum).toEqual({ amount: true });
    });

    it("has no entry for a month with no deposit", async () => {
      await expect(dao.sumGoalDepositsByMonth(userId, [september])).resolves.toEqual([]);
    });
  });
});
