import { PrismaMonthlySummaryDao } from "./prisma-monthly-summary.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaMonthlySummaryDao", () => {
  let dao: PrismaMonthlySummaryDao;
  let db: {
    transaction: { findMany: jest.Mock };
    investment: { aggregate: jest.Mock; groupBy: jest.Mock };
    investmentMovement: { aggregate: jest.Mock; findMany: jest.Mock };
    fund: { findMany: jest.Mock };
    budgetGroup: { findMany: jest.Mock };
    budgetGroupMonthlyTarget: { findMany: jest.Mock };
  };

  const userId = "user-1";
  const april = {
    start: new Date("2026-04-01T00:00:00.000Z"),
    end: new Date("2026-04-30T23:59:59.999Z"),
  };
  const inApril = { gte: april.start, lte: april.end };

  beforeEach(() => {
    db = {
      transaction: { findMany: jest.fn().mockResolvedValue([]) },
      investment: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      investmentMovement: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      fund: { findMany: jest.fn().mockResolvedValue([]) },
      budgetGroup: { findMany: jest.fn().mockResolvedValue([]) },
      budgetGroupMonthlyTarget: { findMany: jest.fn().mockResolvedValue([]) },
    };
    dao = new PrismaMonthlySummaryDao(new PrismaUnitOfWork(db as any));
  });

  describe("listTransactions", () => {
    it("reads this user's transactions for the whole range and nothing else", async () => {
      await dao.listTransactions(userId, april);

      const [arg] = db.transaction.findMany.mock.calls[0]!;
      expect(arg.where.userId).toBe(userId);
      expect(arg.where.date).toEqual(inApril);
      // No status/type narrowing: planned and overdue rows feed plannedVsRealized,
      // and the rows investing and goal deposits wrote stay in — they are real
      // money out of the month.
      expect(Object.keys(arg.where).sort()).toEqual(["date", "userId"]);
    });

    it("flattens the category and turns the Decimal amount into a number", async () => {
      db.transaction.findMany.mockResolvedValue([
        {
          amount: "150.50",
          type: "EXPENSE",
          status: "PAID",
          categoryId: "c1",
          category: { name: "Food", color: "#fff" },
        },
      ]);

      await expect(dao.listTransactions(userId, april)).resolves.toEqual([
        {
          amount: 150.5,
          type: "EXPENSE",
          status: "PAID",
          categoryId: "c1",
          categoryName: "Food",
          categoryColor: "#fff",
        },
      ]);
    });
  });

  describe("sumInvested", () => {
    it("adds new positions and aportes, planned rows left out", async () => {
      db.investment.aggregate.mockResolvedValue({ _sum: { amount: 1000 } });
      db.investmentMovement.aggregate.mockResolvedValue({ _sum: { amount: 500 } });

      await expect(dao.sumInvested(userId, april)).resolves.toBe(1500);

      expect(db.investment.aggregate.mock.calls[0]![0].where).toMatchObject({
        userId,
        isPlanned: false,
        parentId: null,
        date: inApril,
      });
      expect(db.investmentMovement.aggregate.mock.calls[0]![0].where).toMatchObject({
        userId,
        type: "APORTE",
        isPlanned: false,
        date: inApril,
      });
    });
  });

  describe("listBudgetGroups", () => {
    it("lists the groups in display order with their assigned category ids and numeric targets", async () => {
      db.budgetGroup.findMany.mockResolvedValue([
        {
          id: "bg-1",
          name: "Fixed",
          icon: "🏠",
          color: "#fff",
          monthlyTarget: "1500.00",
          incomePct: null,
          sourceType: "CATEGORIES",
          categories: [{ id: "c1" }, { id: "c2" }],
        },
        {
          id: "bg-2",
          name: "Aporte",
          icon: null,
          color: null,
          monthlyTarget: "0.00",
          incomePct: "20.00",
          sourceType: "INVESTMENTS",
          categories: [],
        },
      ]);

      const groups = await dao.listBudgetGroups(userId);

      expect(db.budgetGroup.findMany.mock.calls[0]![0]).toMatchObject({
        where: { userId },
        orderBy: { position: "asc" },
      });
      expect(groups).toEqual([
        {
          id: "bg-1",
          name: "Fixed",
          icon: "🏠",
          color: "#fff",
          monthlyTarget: 1500,
          incomePct: null,
          sourceType: "CATEGORIES",
          categoryIds: ["c1", "c2"],
        },
        {
          id: "bg-2",
          name: "Aporte",
          icon: null,
          color: null,
          monthlyTarget: 0,
          incomePct: 20,
          sourceType: "INVESTMENTS",
          categoryIds: [],
        },
      ]);
    });
  });

  describe("sumInvestedByBudgetGroup", () => {
    it("asks the database nothing when no budget tracks investments", async () => {
      await expect(dao.sumInvestedByBudgetGroup(userId, april, [])).resolves.toEqual([]);

      expect(db.investment.groupBy).not.toHaveBeenCalled();
      expect(db.investmentMovement.findMany).not.toHaveBeenCalled();
    });

    it("adds the opening amount of assigned positions to the aportes on them, per budget", async () => {
      // groupBy = initial amount of assigned positions created this month
      db.investment.groupBy.mockResolvedValue([
        { budgetGroupId: "bg-inv", _sum: { amount: 4000 } },
        { budgetGroupId: "bg-other", _sum: { amount: 250 } },
        { budgetGroupId: null, _sum: { amount: 999 } },
      ]);
      // findMany = APORTE movements on assigned positions this month
      db.investmentMovement.findMany.mockResolvedValue([
        { amount: 1500, investment: { budgetGroupId: "bg-inv" } },
        { amount: 1000, investment: { budgetGroupId: "bg-inv" } },
      ]);

      const totals = await dao.sumInvestedByBudgetGroup(userId, april, ["bg-inv", "bg-other"]);

      // 4000 position initials + 2500 aportes = 6500 assigned this month
      expect(totals).toEqual([
        { budgetGroupId: "bg-inv", amount: 6500 },
        { budgetGroupId: "bg-other", amount: 250 },
      ]);
    });

    it("leaves planned positions and aportes out, and only looks at the given budgets", async () => {
      await dao.sumInvestedByBudgetGroup(userId, april, ["bg-inv"]);

      expect(db.investment.groupBy.mock.calls[0]![0]).toMatchObject({
        by: ["budgetGroupId"],
        where: {
          userId,
          parentId: null,
          isPlanned: false,
          date: inApril,
          budgetGroupId: { in: ["bg-inv"] },
        },
        _sum: { amount: true },
      });
      expect(db.investmentMovement.findMany.mock.calls[0]![0].where).toEqual({
        userId,
        type: "APORTE",
        isPlanned: false,
        date: inApril,
        investment: { budgetGroupId: { in: ["bg-inv"] } },
      });
    });
  });

  describe("sumGoalDepositsByBudgetGroup", () => {
    it("asks the database nothing when no budget tracks goal deposits", async () => {
      await expect(dao.sumGoalDepositsByBudgetGroup(userId, april, [])).resolves.toEqual([]);

      expect(db.fund.findMany).not.toHaveBeenCalled();
    });

    it("sums the deposits into assigned goals per budget, planned ones left out", async () => {
      db.fund.findMany.mockResolvedValue([
        { amount: 800, parent: { budgetGroupId: "bg-fund" } },
        { amount: 400, parent: { budgetGroupId: "bg-fund" } },
      ]);

      const totals = await dao.sumGoalDepositsByBudgetGroup(userId, april, ["bg-fund"]);

      expect(totals).toEqual([{ budgetGroupId: "bg-fund", amount: 1200 }]);
      expect(db.fund.findMany.mock.calls[0]![0].where).toEqual({
        userId,
        parentId: { not: null },
        isPlanned: false,
        date: inApril,
        parent: { budgetGroupId: { in: ["bg-fund"] } },
      });
    });
  });

  describe("listMonthlyTargetOverrides", () => {
    it("reads the month's overrides for this user as numbers", async () => {
      db.budgetGroupMonthlyTarget.findMany.mockResolvedValue([
        { budgetGroupId: "bg-1", amount: "1200.00" },
      ]);

      await expect(dao.listMonthlyTargetOverrides(userId, "2026-04")).resolves.toEqual([
        { budgetGroupId: "bg-1", amount: 1200 },
      ]);
      expect(db.budgetGroupMonthlyTarget.findMany).toHaveBeenCalledWith({
        where: { userId, month: "2026-04" },
        select: { budgetGroupId: true, amount: true },
      });
    });
  });
});
