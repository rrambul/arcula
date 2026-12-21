import { Test, TestingModule } from "@nestjs/testing";
import { GetMonthlySummaryUseCase } from "./get-monthly-summary.use-case";
import {
  MONTHLY_SUMMARY_DAO,
  type IMonthlySummaryDao,
  type SummaryBudgetGroupRow,
  type SummaryTransactionRow,
} from "../daos/monthly-summary.dao.interface";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

const tx = (over: Partial<SummaryTransactionRow> & { amount: number }): SummaryTransactionRow => ({
  type: TransactionType.EXPENSE,
  status: TransactionStatus.PAID,
  categoryId: "c1",
  categoryName: "Food",
  categoryColor: null,
  ...over,
});

const group = (over: Partial<SummaryBudgetGroupRow> & { id: string }): SummaryBudgetGroupRow => ({
  name: over.id,
  icon: null,
  color: null,
  monthlyTarget: 0,
  incomePct: null,
  sourceType: "CATEGORIES",
  categoryIds: [],
  ...over,
});

function makeDao(): jest.Mocked<IMonthlySummaryDao> {
  return {
    listTransactions: jest.fn().mockResolvedValue([]),
    sumInvested: jest.fn().mockResolvedValue({ total: 0, byBudgetGroup: [] }),
    listBudgetGroups: jest.fn().mockResolvedValue([]),
    sumGoalDepositsByBudgetGroup: jest.fn().mockResolvedValue([]),
    listMonthlyTargetOverrides: jest.fn().mockResolvedValue([]),
  };
}

async function makeUseCase(dao: IMonthlySummaryDao): Promise<GetMonthlySummaryUseCase> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [GetMonthlySummaryUseCase, { provide: MONTHLY_SUMMARY_DAO, useValue: dao }],
  }).compile();
  return module.get(GetMonthlySummaryUseCase);
}

describe("GetMonthlySummaryUseCase", () => {
  let useCase: GetMonthlySummaryUseCase;
  let dao: jest.Mocked<IMonthlySummaryDao>;

  const userId = "user-sum-1";
  const month = "2026-04";

  beforeEach(async () => {
    dao = makeDao();
    useCase = await makeUseCase(dao);
  });

  afterEach(() => jest.clearAllMocks());

  it("calculates totals and breakdowns correctly", async () => {
    // two expenses in different categories and one receivable
    dao.listTransactions.mockResolvedValue([
      tx({ categoryId: "c1", categoryName: "Food", categoryColor: "#fff", amount: 100 }),
      tx({
        categoryId: "c2",
        categoryName: "Fuel",
        amount: 50.5,
        status: TransactionStatus.PLANNED,
      }),
      tx({
        categoryId: "c3",
        categoryName: "Salary",
        amount: 2000,
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.RECEIVED,
      }),
    ]);
    dao.sumInvested.mockResolvedValue({ total: 150, byBudgetGroup: [] });

    const result = await useCase.execute(userId, month);

    expect(result.totalExpenses).toBeCloseTo(150.5);
    expect(result.totalIncome).toBeCloseTo(2000);
    expect(result.totalInvestments).toBeCloseTo(150);
    expect(result.balance).toBeCloseTo(2000 - 150.5);

    expect(result.expensesByCategory).toHaveLength(2);
    const food = result.expensesByCategory.find((c) => c.categoryId === "c1");
    expect(food).toBeDefined();
    expect(food!.total).toBeCloseTo(100);
    expect(food!.color).toBe("#fff");

    expect(result.receivablesByCategory).toHaveLength(1);
    expect(result.receivablesByCategory[0]!.total).toBeCloseTo(2000);
  });

  it("counts PLANNED income in plannedIncome", async () => {
    dao.listTransactions.mockResolvedValue([
      tx({
        categoryName: "Freelance",
        amount: 800,
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.PLANNED,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.totalIncome).toBe(800);
    expect(result.plannedVsRealized.plannedIncome).toBe(800);
    expect(result.plannedVsRealized.realizedIncome).toBe(0);
    expect(result.plannedVsRealized.overdueIncome).toBe(0);
  });

  it("counts OVERDUE income in overdueIncome", async () => {
    dao.listTransactions.mockResolvedValue([
      tx({
        categoryName: "Rent",
        amount: 1200,
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.OVERDUE,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.totalIncome).toBe(1200);
    expect(result.plannedVsRealized.overdueIncome).toBe(1200);
    expect(result.plannedVsRealized.realizedIncome).toBe(0);
    expect(result.plannedVsRealized.plannedIncome).toBe(0);
  });

  it("counts OVERDUE expenses in overdueExpenses", async () => {
    dao.listTransactions.mockResolvedValue([
      tx({ categoryName: "Utilities", amount: 350, status: TransactionStatus.OVERDUE }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.totalExpenses).toBe(350);
    expect(result.plannedVsRealized.overdueExpenses).toBe(350);
    expect(result.plannedVsRealized.realizedExpenses).toBe(0);
    expect(result.plannedVsRealized.plannedExpenses).toBe(0);
  });

  it("handles empty results", async () => {
    const result = await useCase.execute(userId, month);

    expect(result.totalExpenses).toBe(0);
    expect(result.totalIncome).toBe(0);
    expect(result.totalInvestments).toBe(0);
    expect(result.expensesByCategory).toHaveLength(0);
    expect(result.receivablesByCategory).toHaveLength(0);
  });

  it("keeps the transaction an investment wrote in the expenses, apart from the invested total", async () => {
    // The balance drops the way the account did; totalInvestments is reported
    // beside it, never added to the expenses a second time. The DAO hands the
    // linked row over like any other, so the use case sees it here.
    dao.listTransactions.mockResolvedValue([
      tx({ categoryId: "inv-cat", categoryName: "Investimentos", amount: 1000 }),
      tx({
        categoryId: "sal",
        categoryName: "Salary",
        amount: 5000,
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.RECEIVED,
      }),
    ]);
    dao.sumInvested.mockResolvedValue({ total: 1000, byBudgetGroup: [] });

    const result = await useCase.execute(userId, month);

    expect(result.totalExpenses).toBe(1000);
    expect(result.totalInvestments).toBe(1000);
    expect(result.balance).toBe(4000);
  });
});

describe("GetMonthlySummaryUseCase - budget group summary", () => {
  let useCase: GetMonthlySummaryUseCase;
  let dao: jest.Mocked<IMonthlySummaryDao>;
  const userId = "user-bg";
  const month = "2026-04";
  const april = {
    start: new Date("2026-04-01T00:00:00.000Z"),
    end: new Date("2026-04-30T23:59:59.999Z"),
  };

  beforeEach(async () => {
    dao = makeDao();
    useCase = await makeUseCase(dao);
  });

  afterEach(() => jest.clearAllMocks());

  it("sums expense category totals for a CATEGORIES group", async () => {
    dao.listTransactions.mockResolvedValue([
      tx({ categoryId: "c1", categoryName: "Rent", amount: 800 }),
      tx({ categoryId: "c2", categoryName: "Power", amount: 200 }),
      tx({ categoryId: "c3", categoryName: "Fun", amount: 500 }),
    ]);
    dao.listBudgetGroups.mockResolvedValue([
      group({
        id: "bg-1",
        name: "Fixed",
        icon: "🏠",
        color: "#fff",
        monthlyTarget: 1500,
        categoryIds: ["c1", "c2"],
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.budgetGroupSummary).toHaveLength(1);
    expect(result.budgetGroupSummary[0]).toMatchObject({
      budgetGroupId: "bg-1",
      name: "Fixed",
      monthlyTarget: 1500,
      actual: 1000, // c1 (800) + c2 (200), excludes c3
      sourceType: "CATEGORIES",
    });
  });

  it("takes an INVESTMENTS group's actual from the money put into its assigned positions", async () => {
    dao.listBudgetGroups.mockResolvedValue([
      group({
        id: "bg-inv",
        name: "Investing",
        icon: "📈",
        monthlyTarget: 8000,
        sourceType: "INVESTMENTS",
      }),
    ]);
    dao.sumInvested.mockResolvedValue({
      total: 7000,
      byBudgetGroup: [{ budgetGroupId: "bg-inv", amount: 6500 }],
    });

    const result = await useCase.execute(userId, month);

    expect(dao.sumInvested).toHaveBeenCalledWith(userId, april);
    expect(result.totalInvestments).toBe(7000);
    expect(result.budgetGroupSummary[0]).toMatchObject({ budgetGroupId: "bg-inv", actual: 6500 });
  });

  it("takes a FUND_DEPOSITS group's actual from the deposits into its assigned goals", async () => {
    dao.listBudgetGroups.mockResolvedValue([
      group({
        id: "bg-fund",
        name: "Savings",
        icon: "💰",
        monthlyTarget: 2000,
        sourceType: "FUND_DEPOSITS",
      }),
    ]);
    dao.sumGoalDepositsByBudgetGroup.mockResolvedValue([
      { budgetGroupId: "bg-fund", amount: 1200 },
    ]);

    const result = await useCase.execute(userId, month);

    expect(dao.sumGoalDepositsByBudgetGroup).toHaveBeenCalledWith(userId, april);
    expect(result.budgetGroupSummary[0]).toMatchObject({ budgetGroupId: "bg-fund", actual: 1200 });
  });

  it("isolates each budget to only its assigned items", async () => {
    dao.listBudgetGroups.mockResolvedValue([
      group({ id: "bg-a", name: "Retirement", monthlyTarget: 5000, sourceType: "INVESTMENTS" }),
      group({ id: "bg-b", name: "Stocks", monthlyTarget: 5000, sourceType: "INVESTMENTS" }),
    ]);
    dao.sumInvested.mockResolvedValue({
      total: 1250,
      byBudgetGroup: [
        { budgetGroupId: "bg-a", amount: 1000 },
        { budgetGroupId: "bg-b", amount: 250 },
      ],
    });

    const result = await useCase.execute(userId, month);

    const byId = Object.fromEntries(
      result.budgetGroupSummary.map((b) => [b.budgetGroupId, b.actual]),
    );
    expect(byId["bg-a"]).toBe(1000);
    expect(byId["bg-b"]).toBe(250);
  });

  it("starts every read at once, without waiting for the budget groups", async () => {
    let releaseGroups!: (rows: []) => void;
    dao.listBudgetGroups.mockReturnValueOnce(
      new Promise((resolve) => {
        releaseGroups = resolve;
      }),
    );

    const pending = useCase.execute(userId, month);
    await Promise.resolve();

    expect(dao.listTransactions).toHaveBeenCalledTimes(1);
    expect(dao.sumInvested).toHaveBeenCalledTimes(1);
    expect(dao.sumGoalDepositsByBudgetGroup).toHaveBeenCalledTimes(1);
    expect(dao.listMonthlyTargetOverrides).toHaveBeenCalledTimes(1);
    releaseGroups([]);
    await expect(pending).resolves.toMatchObject({ budgetGroupSummary: [] });
  });

  it("propagates a failure of the budget queries instead of reporting an empty budget", async () => {
    dao.listBudgetGroups.mockRejectedValue(new Error("connection reset"));
    await expect(useCase.execute(userId, month)).rejects.toThrow("connection reset");

    dao.listBudgetGroups.mockResolvedValue([group({ id: "bg-1", sourceType: "INVESTMENTS" })]);
    dao.sumInvested.mockRejectedValue(new Error("timeout"));
    await expect(useCase.execute(userId, month)).rejects.toThrow("timeout");
  });

  it("uses a per-month override when one exists for the requested month", async () => {
    dao.listBudgetGroups.mockResolvedValue([
      group({ id: "bg-1", name: "Groceries", monthlyTarget: 800 }),
    ]);
    dao.listMonthlyTargetOverrides.mockResolvedValue([{ budgetGroupId: "bg-1", amount: 1200 }]);

    const result = await useCase.execute(userId, month);

    expect(dao.listMonthlyTargetOverrides).toHaveBeenCalledWith(userId, month);
    expect(result.budgetGroupSummary[0]).toMatchObject({
      budgetGroupId: "bg-1",
      monthlyTarget: 1200,
    });
  });

  it("resolves an INVESTMENTS group with incomePct as that share of the month's income", async () => {
    dao.listTransactions.mockResolvedValue([
      tx({
        type: TransactionType.RECEIVABLE,
        amount: 10000,
        status: TransactionStatus.RECEIVED,
        categoryId: "c-sal",
        categoryName: "Salary",
      }),
      tx({
        type: TransactionType.RECEIVABLE,
        amount: 2000,
        status: TransactionStatus.PLANNED,
        categoryId: "c-fre",
        categoryName: "Freela",
      }),
    ]);
    dao.listBudgetGroups.mockResolvedValue([
      group({
        id: "bg-pct",
        name: "Aporte",
        monthlyTarget: 1500,
        incomePct: 20,
        sourceType: "INVESTMENTS",
      }),
      group({ id: "bg-fixed", name: "Fixed", monthlyTarget: 800 }),
      group({
        id: "bg-over",
        name: "Overridden",
        monthlyTarget: 500,
        incomePct: 10,
        sourceType: "INVESTMENTS",
      }),
    ]);
    // An override still wins over the share of income.
    dao.listMonthlyTargetOverrides.mockResolvedValue([{ budgetGroupId: "bg-over", amount: 900 }]);

    const result = await useCase.execute(userId, month);

    const byId = Object.fromEntries(
      result.budgetGroupSummary.map((b) => [b.budgetGroupId, b.monthlyTarget]),
    );
    expect(byId["bg-pct"]).toBe(2400); // 20% of 12000
    expect(byId["bg-fixed"]).toBe(800);
    expect(byId["bg-over"]).toBe(900);
  });

  it("falls back to the standing monthlyTarget for a share-of-income group in a month with no income", async () => {
    dao.listBudgetGroups.mockResolvedValue([
      group({
        id: "bg-pct",
        name: "Aporte",
        monthlyTarget: 1500,
        incomePct: 20,
        sourceType: "INVESTMENTS",
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.budgetGroupSummary[0]).toMatchObject({
      budgetGroupId: "bg-pct",
      monthlyTarget: 1500,
    });
  });

  it("falls back to the standing default when no override exists for the month", async () => {
    dao.listBudgetGroups.mockResolvedValue([
      group({ id: "bg-1", name: "Groceries", monthlyTarget: 800 }),
      group({ id: "bg-2", name: "Fun", monthlyTarget: 300 }),
    ]);
    // Only bg-1 has an override; bg-2 keeps its default.
    dao.listMonthlyTargetOverrides.mockResolvedValue([{ budgetGroupId: "bg-1", amount: 1200 }]);

    const result = await useCase.execute(userId, month);

    const byId = Object.fromEntries(
      result.budgetGroupSummary.map((b) => [b.budgetGroupId, b.monthlyTarget]),
    );
    expect(byId["bg-1"]).toBe(1200);
    expect(byId["bg-2"]).toBe(300);
  });
});

describe("GetMonthlySummaryUseCase - repeat spending in one category", () => {
  let useCase: GetMonthlySummaryUseCase;
  let dao: jest.Mocked<IMonthlySummaryDao>;
  const userId = "user-agg";
  const month = "2026-04";

  beforeEach(async () => {
    dao = makeDao();
    useCase = await makeUseCase(dao);
  });

  afterEach(() => jest.clearAllMocks());

  it("adds up every expense in a category instead of keeping only the last one", async () => {
    // Five grocery runs plus one unrelated expense: the pie chart must show one
    // Groceries slice worth all five, not just the newest purchase.
    const groceries = (amount: number, status: TransactionStatus) =>
      tx({ categoryId: "c1", categoryName: "Groceries", categoryColor: "#0f0", amount, status });
    dao.listTransactions.mockResolvedValue([
      groceries(45.9, TransactionStatus.PAID),
      groceries(12.35, TransactionStatus.PAID),
      groceries(7.75, TransactionStatus.PLANNED),
      groceries(100, TransactionStatus.OVERDUE),
      groceries(3.99, TransactionStatus.PAID),
      tx({ categoryId: "c2", categoryName: "Fuel", amount: 20.01 }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.expensesByCategory).toHaveLength(2);
    expect(result.expensesByCategory).toContainEqual({
      categoryId: "c1",
      categoryName: "Groceries",
      color: "#0f0",
      total: 169.99,
    });
    expect(result.expensesByCategory).toContainEqual({
      categoryId: "c2",
      categoryName: "Fuel",
      color: null,
      total: 20.01,
    });
    // The breakdown must never come out lighter than the headline number.
    expect(result.totalExpenses).toBe(190);
    expect(result.expensesByCategory.reduce((sum, c) => sum + c.total, 0)).toBeCloseTo(
      result.totalExpenses,
    );
  });

  it("adds up every receivable in a category instead of keeping only the last one", async () => {
    const salary = (amount: number, status: TransactionStatus) =>
      tx({
        categoryId: "c9",
        categoryName: "Salary",
        categoryColor: "#00f",
        amount,
        status,
        type: TransactionType.RECEIVABLE,
      });
    dao.listTransactions.mockResolvedValue([
      salary(1500.5, TransactionStatus.RECEIVED),
      salary(750.25, TransactionStatus.PLANNED),
      salary(99.25, TransactionStatus.OVERDUE),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.receivablesByCategory).toEqual([
      { categoryId: "c9", categoryName: "Salary", color: "#00f", total: 2350 },
    ]);
    expect(result.totalIncome).toBe(2350);
  });

  it("counts every purchase in an assigned category against the budget, not just one", async () => {
    dao.listTransactions.mockResolvedValue([
      tx({ categoryId: "c1", categoryName: "Groceries", amount: 300 }),
      tx({ categoryId: "c1", categoryName: "Groceries", amount: 250 }),
      tx({ categoryId: "c1", categoryName: "Groceries", amount: 200 }),
    ]);
    dao.listBudgetGroups.mockResolvedValue([
      group({ id: "bg-1", name: "Groceries", monthlyTarget: 600, categoryIds: ["c1"] }),
    ]);

    const result = await useCase.execute(userId, month);

    // 750 spent against a 600 target: blown, not comfortably under at 200.
    expect(result.budgetGroupSummary[0]).toMatchObject({
      budgetGroupId: "bg-1",
      monthlyTarget: 600,
      actual: 750,
    });
  });
});

describe("GetMonthlySummaryUseCase - the month window it asks the DAO for", () => {
  let useCase: GetMonthlySummaryUseCase;
  let dao: jest.Mocked<IMonthlySummaryDao>;
  const userId = "user-scope";

  beforeEach(async () => {
    dao = makeDao();
    useCase = await makeUseCase(dao);
  });

  afterEach(() => jest.clearAllMocks());

  it("reads this user's transactions and invested total for the whole requested month", async () => {
    await useCase.execute(userId, "2026-04");

    const april = {
      start: new Date("2026-04-01T00:00:00.000Z"),
      end: new Date("2026-04-30T23:59:59.999Z"),
    };
    expect(dao.listTransactions).toHaveBeenCalledWith(userId, april);
    expect(dao.sumInvested).toHaveBeenCalledWith(userId, april);
  });

  it("stretches the window to the real last day of a short month", async () => {
    await useCase.execute(userId, "2024-02");

    const [, range] = dao.listTransactions.mock.calls[0]!;
    expect(range.start.toISOString()).toBe("2024-02-01T00:00:00.000Z");
    expect(range.end.toISOString()).toBe("2024-02-29T23:59:59.999Z");
  });
});
