import { PrismaClient } from "@arcula/database";
import { getMonthRange } from "@arcula/shared-utils";
import type { PrismaService } from "../../src/infrastructure/prisma/prisma.service";
import { PrismaUnitOfWork } from "../../src/infrastructure/unit-of-work/prisma-unit-of-work";
import {
  sumGoalDepositsInRange,
  sumInvestedInRange,
} from "../../src/infrastructure/ledger/linked-rows";
import { PrismaMonthlySummaryDao } from "../../src/modules/summary/infrastructure/daos/prisma-monthly-summary.dao";
import { GetMonthlySummaryUseCase } from "../../src/modules/summary/application/queries/get-monthly-summary.use-case";
import { PrismaMonthlyAllowanceDao } from "../../src/modules/allowance/infrastructure/daos/prisma-monthly-allowance.dao";
import { GetMonthlyAllowanceUseCase } from "../../src/modules/allowance/application/queries/get-monthly-allowance.use-case";
import { PrismaIncomeCommitmentDao } from "../../src/modules/commitments/infrastructure/daos/prisma-income-commitment.dao";
import { createCategory, createUser, prisma, resetDatabase, uow } from "./database";

/**
 * The dashboard reads that were folded into fewer queries (summary, allowance,
 * commitments) on a real Postgres: the raw SQL against the Prisma sums it
 * replaced, month-boundary days, planned rows and other users' rows, and the
 * number of queries each request makes.
 */

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const range = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return getMonthRange(y!, m!);
};

interface Seeded {
  userId: string;
  investGroup: string;
  otherInvestGroup: string;
  goalGroup: string;
  categoryId: string;
}

/** One user's month of money around November 2026, boundary days included. */
async function seed(): Promise<Seeded> {
  const userId = await createUser();
  const categoryId = await createCategory(userId);
  const group = (name: string, sourceType: "INVESTMENTS" | "FUND_DEPOSITS") =>
    prisma.budgetGroup.create({ data: { userId, name, monthlyTarget: 100, sourceType } });
  const [invest, otherInvest, goals] = await Promise.all([
    group("Invest", "INVESTMENTS"),
    group("Other invest", "INVESTMENTS"),
    group("Goals", "FUND_DEPOSITS"),
  ]);

  const position = (data: {
    amount: number;
    date: string;
    isPlanned?: boolean;
    budgetGroupId?: string;
  }) =>
    prisma.investment.create({
      data: {
        userId,
        name: "Position",
        type: "FIXED_INCOME",
        amount: data.amount,
        date: day(data.date),
        isPlanned: data.isPlanned ?? false,
        budgetGroupId: data.budgetGroupId ?? null,
      },
    });
  // Started in October: only its November aportes count in November.
  const old = await position({ amount: 9000, date: "2026-10-31", budgetGroupId: invest.id });
  const fresh = await position({ amount: 1000.1, date: "2026-11-01", budgetGroupId: invest.id });
  await position({ amount: 300.25, date: "2026-11-30", budgetGroupId: otherInvest.id });
  await position({ amount: 50, date: "2026-11-15" }); // no budget: in the total only
  await position({ amount: 777, date: "2026-11-15", isPlanned: true, budgetGroupId: invest.id });
  await position({ amount: 888, date: "2026-12-01", budgetGroupId: invest.id });
  const movement = (
    investmentId: string,
    type: "APORTE" | "RESGATE",
    amount: number,
    date: string,
    isPlanned = false,
  ) =>
    prisma.investmentMovement.create({
      data: { userId, investmentId, type, amount, date: day(date), isPlanned },
    });
  await movement(old.id, "APORTE", 200.3, "2026-11-30");
  await movement(fresh.id, "APORTE", 99.99, "2026-11-10");
  await movement(old.id, "APORTE", 500, "2026-11-11", true);
  await movement(old.id, "RESGATE", 400, "2026-11-12");
  await movement(old.id, "APORTE", 600, "2026-10-31");

  const goal = await prisma.fund.create({
    data: { userId, name: "Trip", amount: 100, date: day("2026-10-01"), budgetGroupId: goals.id },
  });
  const loose = await prisma.fund.create({
    data: { userId, name: "Loose", amount: 70, date: day("2026-11-02") },
  });
  const deposit = (parentId: string, amount: number, date: string, isPlanned = false) =>
    prisma.fund.create({
      data: { userId, name: "Deposit", parentId, amount, date: day(date), isPlanned },
    });
  await deposit(goal.id, 250.5, "2026-11-01");
  await deposit(goal.id, 49.5, "2026-11-30");
  await deposit(goal.id, 999, "2026-11-20", true);
  await deposit(goal.id, 123, "2026-12-01");
  await deposit(loose.id, 40, "2026-11-05");

  return {
    userId,
    investGroup: invest.id,
    otherInvestGroup: otherInvest.id,
    goalGroup: goals.id,
    categoryId,
  };
}

/**
 * A Prisma client that counts the queries it sends. Query events can arrive a
 * moment after the awaited call returns, so `queriesOf` lets them settle before
 * and after the work it measures.
 */
function countingClient() {
  const client = new PrismaClient({
    datasources: { db: { url: process.env.INTEGRATION_DATABASE_URL! } },
    log: [{ emit: "event", level: "query" }],
  });
  let queries = 0;
  client.$on("query", () => {
    queries++;
  });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 200));
  async function queriesOf<T>(work: () => Promise<T>): Promise<{ result: T; queries: number }> {
    await settle();
    queries = 0;
    const result = await work();
    await settle();
    return { result, queries };
  }
  return { client, queriesOf, uow: new PrismaUnitOfWork(client as unknown as PrismaService) };
}

describe("dashboard reads on Postgres", () => {
  const summaryDao = new PrismaMonthlySummaryDao(uow);
  const allowanceDao = new PrismaMonthlyAllowanceDao(uow);
  const commitmentDao = new PrismaIncomeCommitmentDao(uow);
  let me: Seeded;

  beforeEach(async () => {
    await resetDatabase();
    me = await seed();
    await seed(); // another user with the same rows, never counted for `me`
  });
  afterAll(() => prisma.$disconnect());

  describe("monthly summary", () => {
    it("splits invested money by budget group, and its total is the ledger's own sum", async () => {
      const november = range("2026-11");

      const invested = await summaryDao.sumInvested(me.userId, november);

      expect(invested.total).toBeCloseTo(
        await sumInvestedInRange(prisma, me.userId, november.start, november.end),
        10,
      );
      // 1000.10 + 200.30 + 99.99 + 300.25 + 50 (no budget)
      expect(invested.total).toBeCloseTo(1650.64, 10);
      expect(
        Object.fromEntries(invested.byBudgetGroup.map((r) => [r.budgetGroupId, r.amount])),
      ).toEqual({ [me.investGroup]: 1300.39, [me.otherInvestGroup]: 300.25 });
    });

    it("sums the deposits per budget group of their goal, planned and out-of-month left out", async () => {
      const deposits = await summaryDao.sumGoalDepositsByBudgetGroup(me.userId, range("2026-11"));

      expect(deposits).toEqual([{ budgetGroupId: me.goalGroup, amount: 300 }]);
    });

    it("answers in seven queries, every one started at once", async () => {
      const counting = countingClient();
      const useCase = new GetMonthlySummaryUseCase(new PrismaMonthlySummaryDao(counting.uow));
      await prisma.transaction.create({
        data: {
          userId: me.userId,
          categoryId: me.categoryId,
          title: "Groceries",
          amount: 10,
          date: day("2026-11-05"),
          type: "EXPENSE",
          status: "PAID",
        },
      });

      try {
        await counting.client.$connect();
        const { result: summary, queries } = await counting.queriesOf(() =>
          useCase.execute(me.userId, "2026-11"),
        );

        expect(queries).toBeLessThanOrEqual(7);
        expect(summary.totalInvestments).toBe(1650.64);
        expect(summary.budgetGroupSummary.map((b) => [b.name, b.actual])).toEqual(
          expect.arrayContaining([
            ["Invest", 1300.39],
            ["Other invest", 300.25],
            ["Goals", 300],
          ]),
        );
      } finally {
        await counting.client.$disconnect();
      }
    });
  });

  describe("allowance", () => {
    const months = ["2026-10", "2026-11", "2026-12"];

    it("reads several months in one query per table and buckets every row in its own month", async () => {
      const ranges = months.map(range);
      // A transaction on each boundary day, and one in a month nobody asked about.
      for (const date of ["2026-10-31", "2026-11-01", "2026-11-30", "2026-12-01", "2027-01-01"]) {
        await prisma.transaction.create({
          data: {
            userId: me.userId,
            categoryId: me.categoryId,
            title: date,
            amount: 1,
            date: day(date),
            type: "EXPENSE",
            status: "PLANNED",
          },
        });
      }

      const rows = await allowanceDao.listUnlinkedTransactions(me.userId, [ranges[0]!, ranges[2]!]);
      expect(rows.map((r) => r.date.toISOString().slice(0, 10)).sort()).toEqual([
        "2026-10-31",
        "2026-12-01",
      ]);

      const invested = await allowanceDao.sumInvestedByMonth(me.userId, ranges);
      const deposited = await allowanceDao.sumGoalDepositsByMonth(me.userId, ranges);
      for (const [i, month] of months.entries()) {
        const { start, end } = ranges[i]!;
        const investedInMonth = invested.find((r) => r.month === month)?.amount ?? 0;
        const depositedInMonth = deposited.find((r) => r.month === month)?.amount ?? 0;
        expect(investedInMonth).toBeCloseTo(
          await sumInvestedInRange(prisma, me.userId, start, end),
          10,
        );
        expect(depositedInMonth).toBeCloseTo(
          await sumGoalDepositsInRange(prisma, me.userId, start, end),
          10,
        );
      }
    });

    it("makes as many queries for twelve months as for one", async () => {
      const counting = countingClient();
      const useCase = new GetMonthlyAllowanceUseCase(new PrismaMonthlyAllowanceDao(counting.uow));
      try {
        await counting.client.$connect();
        const single = await counting.queriesOf(() => useCase.executeMany(me.userId, ["2026-11"]));
        const [one] = single.result;

        const year = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);
        const batch = await counting.queriesOf(() => useCase.executeMany(me.userId, year));
        const many = batch.result;

        expect(batch.queries).toBe(single.queries);
        expect(single.queries).toBeLessThanOrEqual(8);
        expect(many.find((m) => m.month === "2026-11")).toEqual(one);
        expect(one!.invested).toBe(1650.64);
        expect(one!.goalDeposited).toBe(410); // 70 opening + 250.50 + 49.50 + 40
      } finally {
        await counting.client.$disconnect();
      }
    });
  });

  describe("income commitment", () => {
    it("groups the horizon's expense parcelas by purchase with the purchase's title, in one query", async () => {
      const purchase = await prisma.installmentPurchase.create({
        data: {
          userId: me.userId,
          title: "Sofá",
          totalAmount: 300,
          numInstallments: 3,
          firstInstallmentDate: day("2026-10-31"),
        },
      });
      const parcela = (date: string, amount: number, type: "EXPENSE" | "RECEIVABLE" = "EXPENSE") =>
        prisma.transaction.create({
          data: {
            userId: me.userId,
            categoryId: me.categoryId,
            installmentPurchaseId: purchase.id,
            title: "Sofá",
            amount,
            date: day(date),
            type,
            status: "PLANNED",
          },
        });
      await parcela("2026-10-31", 100); // before the horizon
      await parcela("2026-11-01", 100.1);
      await parcela("2026-12-31", 99.9);
      await parcela("2026-12-15", 5, "RECEIVABLE"); // not an expense
      await parcela("2027-01-01", 100); // after the horizon

      const horizon = { start: range("2026-11").start, end: range("2026-12").end };
      const rows = await commitmentDao.listInstallmentBreakdown(me.userId, horizon);

      expect(rows).toEqual([
        { installmentPurchaseId: purchase.id, title: "Sofá", count: 2, total: 200 },
      ]);
    });
  });
});
