import { PrismaMonthlySummaryDao } from "./prisma-monthly-summary.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaMonthlySummaryDao", () => {
  let dao: PrismaMonthlySummaryDao;
  let db: {
    transaction: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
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
      $queryRaw: jest.fn().mockResolvedValue([]),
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
    /** The SQL text and the values of the one raw query. */
    const rawCall = () => {
      const [strings, ...values] = db.$queryRaw.mock.calls[0]! as [
        TemplateStringsArray,
        ...unknown[],
      ];
      return { sql: strings.join("?"), values };
    };

    it("splits the month's invested money by budget group and adds every group into the total", async () => {
      db.$queryRaw.mockResolvedValue([
        { budget_group_id: "bg-inv", total: "6500.00" },
        { budget_group_id: "bg-other", total: "250.00" },
        { budget_group_id: null, total: "999.50" },
      ]);

      await expect(dao.sumInvested(userId, april)).resolves.toEqual({
        total: 7749.5,
        byBudgetGroup: [
          { budgetGroupId: "bg-inv", amount: 6500 },
          { budgetGroupId: "bg-other", amount: 250 },
        ],
      });
    });

    it("reads new positions and aportes of this user in the month's days, planned rows left out, in one query", async () => {
      await expect(dao.sumInvested(userId, april)).resolves.toEqual({
        total: 0,
        byBudgetGroup: [],
      });

      expect(db.$queryRaw).toHaveBeenCalledTimes(1);
      const { sql, values } = rawCall();
      expect(values).toEqual([
        userId,
        "2026-04-01",
        "2026-04-30",
        userId,
        "2026-04-01",
        "2026-04-30",
      ]);
      expect(sql).toContain('"parent_id" IS NULL');
      expect(sql).toContain(`"type" = 'APORTE'`);
      expect(sql.match(/"is_planned" = false/g)).toHaveLength(2);
      expect(sql).toContain('GROUP BY i."budget_group_id"');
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

  describe("sumGoalDepositsByBudgetGroup", () => {
    it("sums the month's deposits per budget group of their goal, in one query", async () => {
      db.$queryRaw.mockResolvedValue([
        { budget_group_id: "bg-fund", total: "1200.00" },
        { budget_group_id: "bg-trip", total: "80.10" },
      ]);

      await expect(dao.sumGoalDepositsByBudgetGroup(userId, april)).resolves.toEqual([
        { budgetGroupId: "bg-fund", amount: 1200 },
        { budgetGroupId: "bg-trip", amount: 80.1 },
      ]);

      const [strings, ...values] = db.$queryRaw.mock.calls[0]! as [
        TemplateStringsArray,
        ...unknown[],
      ];
      const sql = strings.join("?");
      expect(values).toEqual([userId, "2026-04-01", "2026-04-30"]);
      expect(sql).toContain('JOIN "funds" p ON p."id" = c."parent_id"');
      expect(sql).toContain('c."is_planned" = false');
      expect(sql).toContain('p."budget_group_id" IS NOT NULL');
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
