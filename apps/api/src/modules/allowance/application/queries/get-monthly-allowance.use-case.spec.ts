import { Test, TestingModule } from "@nestjs/testing";
import { GetMonthlyAllowanceUseCase } from "./get-monthly-allowance.use-case";
import {
  MONTHLY_ALLOWANCE_DAO,
  type AllowanceBudgetGroupRow,
  type AllowanceTransactionRow,
  type IMonthlyAllowanceDao,
} from "../daos/monthly-allowance.dao.interface";

describe("GetMonthlyAllowanceUseCase", () => {
  let useCase: GetMonthlyAllowanceUseCase;
  let dao: jest.Mocked<IMonthlyAllowanceDao>;
  const userId = "user-1";

  // September 2026 unless said otherwise: the month most tests ask about.
  const txn = (over: Partial<AllowanceTransactionRow>): AllowanceTransactionRow => ({
    date: new Date("2026-09-15T00:00:00Z"),
    type: "EXPENSE",
    amount: 0,
    status: "PAID",
    installmentPurchaseId: null,
    recurringGroupId: null,
    fundId: null,
    creditCardId: null,
    ...over,
  });
  const income = (amount: number) => txn({ type: "RECEIVABLE", amount });
  const variable = (amount: number, over: Partial<AllowanceTransactionRow> = {}) =>
    txn({ amount, ...over });
  const on = (iso: string) => new Date(`${iso}T00:00:00Z`);
  /** A DAO sum for one month (September 2026 unless said otherwise). */
  const inMonth = (amount: number, month = "2026-09") => [{ month, amount }];
  const budget = (
    over: Partial<AllowanceBudgetGroupRow> & { id: string },
  ): AllowanceBudgetGroupRow => ({
    monthlyTarget: 0,
    incomePct: null,
    stretchTarget: null,
    sourceType: "INVESTMENTS",
    ...over,
  });

  beforeEach(async () => {
    dao = {
      listReservingBudgetGroups: jest.fn().mockResolvedValue([]),
      listGoalsWithDeadline: jest.fn().mockResolvedValue([]),
      listMonthlyTargetOverrides: jest.fn().mockResolvedValue([]),
      listUnlinkedTransactions: jest.fn().mockResolvedValue([]),
      sumInvestedByMonth: jest.fn().mockResolvedValue([]),
      sumGoalDepositsByMonth: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [GetMonthlyAllowanceUseCase, { provide: MONTHLY_ALLOWANCE_DAO, useValue: dao }],
    }).compile();

    useCase = module.get(GetMonthlyAllowanceUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("claims what was invested through the investments themselves, never through the transactions they wrote", async () => {
    // The DAO already leaves the linked rows out; what it hands over is spending.
    dao.listUnlinkedTransactions.mockResolvedValue([income(10000), variable(300)]);
    dao.sumInvestedByMonth.mockResolvedValue(inMonth(2500));

    const result = await useCase.execute(userId, "2026-09");

    expect(result.invested).toBe(2500);
    expect(result.investmentReserved).toBe(2500);
    expect(result.variableSpent).toBe(300);
    expect(result.allowance).toBe(7500);
  });

  it("sizes a share-of-income budget by the income the DAO hands over", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([income(5000)]);
    dao.listReservingBudgetGroups.mockResolvedValue([budget({ id: "bg1", incomePct: 20 })]);

    const result = await useCase.execute(userId, "2026-09");

    expect(result.expectedIncome).toBe(5000);
    expect(result.investmentFloor).toBe(1000);
  });

  it("reads goal deposits from the goals themselves, and not from money spent out of a goal", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([
      income(10000),
      // Money spent *from* a goal — not a deposit.
      txn({ amount: 100, fundId: "f1" }),
    ]);
    dao.sumGoalDepositsByMonth.mockResolvedValue(inMonth(400));

    const result = await useCase.execute(userId, "2026-09");

    expect(result.goalDeposited).toBe(400);
    expect(result.goalReserved).toBe(400);
    expect(result.variableSpent).toBe(0);
    expect(result.allowance).toBe(9600);
  });

  it("asks the DAO for the month's transactions, investments and goal deposits over the same window", async () => {
    await useCase.execute(userId, "2026-09");

    const september = {
      start: new Date("2026-09-01T00:00:00.000Z"),
      end: new Date("2026-09-30T23:59:59.999Z"),
    };
    expect(dao.listUnlinkedTransactions).toHaveBeenCalledWith(userId, [september]);
    expect(dao.sumInvestedByMonth).toHaveBeenCalledWith(userId, [september]);
    expect(dao.sumGoalDepositsByMonth).toHaveBeenCalledWith(userId, [september]);
  });

  it("claims the aporte off the top and burns the rest down with variable spend", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([
      income(25400),
      txn({ amount: 1700, installmentPurchaseId: "ip1" }),
      txn({ amount: 4400, recurringGroupId: "rg1" }),
      variable(4310, { creditCardId: "cc1" }),
    ]);
    dao.listReservingBudgetGroups.mockResolvedValue([budget({ id: "bg1", monthlyTarget: 8000 })]);

    const result = await useCase.execute(userId, "2026-09");

    expect(result.expectedIncome).toBe(25400);
    expect(result.installmentCommitted).toBe(1700);
    expect(result.recurringCommitted).toBe(4400);
    expect(result.fixedCommitted).toBe(6100);
    expect(result.investmentFloor).toBe(8000);
    expect(result.investmentReserved).toBe(8000);
    // 25400 − 6100 fixed − 8000 aporte
    expect(result.allowance).toBe(11300);
    expect(result.variableSpent).toBe(4310);
    expect(result.stillAvailable).toBe(6990);
    expect(result.spentPct).toBe(38.1);
  });

  it("puts every expense in at most one bucket, and none for one paid from a goal", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([
      income(10000),
      // A parcela paid from a goal: the goal already holds that money, so it is
      // neither a goal deposit nor a fixed cost.
      txn({ amount: 500, fundId: "f1", recurringGroupId: "rg1", installmentPurchaseId: "ip1" }),
      // Recurring *and* an installment: counted once, as an installment.
      txn({ amount: 300, installmentPurchaseId: "ip2", recurringGroupId: "rg2" }),
      variable(200),
    ]);

    const result = await useCase.execute(userId, "2026-09");

    expect(result.goalDeposited).toBe(0);
    expect(result.installmentCommitted).toBe(300);
    expect(result.recurringCommitted).toBe(0);
    expect(result.variableSpent).toBe(200);
    // Nothing double-counted: 10000 − 300 = 9700
    expect(result.allowance).toBe(9700);
  });

  it("reserves what was actually invested when it overshoots the floor", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
    dao.listReservingBudgetGroups.mockResolvedValue([budget({ id: "bg1", monthlyTarget: 2000 })]);
    dao.sumInvestedByMonth.mockResolvedValue(inMonth(3500));

    const result = await useCase.execute(userId, "2026-09");

    expect(result.invested).toBe(3500);
    expect(result.investmentReserved).toBe(3500);
    expect(result.allowance).toBe(6500);
  });

  it("prefers a per-month target override over the standing default", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
    dao.listReservingBudgetGroups.mockResolvedValue([
      budget({ id: "bg1", monthlyTarget: 2000 }),
      budget({ id: "bg2", monthlyTarget: 500, sourceType: "FUND_DEPOSITS" }),
    ]);
    dao.listMonthlyTargetOverrides.mockResolvedValue([
      { budgetGroupId: "bg1", month: "2026-09", amount: 3500 },
    ]);

    const result = await useCase.execute(userId, "2026-09");

    expect(result.investmentFloor).toBe(3500);
    expect(result.goalTarget).toBe(500);
    expect(result.reservedForFuture).toBe(4000);
    expect(result.allowance).toBe(6000);
  });

  describe("share-of-income floor", () => {
    it("resolves the floor as incomePct of the month's income and claims it off the top", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(8000), income(2000), variable(500)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 1500, incomePct: 20 }),
      ]);

      const result = await useCase.execute(userId, "2026-09");

      expect(result.investmentFloor).toBe(2000); // 20% of 10000, not the 1500 default
      expect(result.investmentReserved).toBe(2000);
      expect(result.allowance).toBe(8000);
      expect(result.stillAvailable).toBe(7500);
      expect(result.investmentIncomePct).toBe(20);
    });

    it("falls back to monthlyTarget when the month has no income on file", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([variable(100)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 1500, incomePct: 20 }),
      ]);

      const result = await useCase.execute(userId, "2026-09");

      expect(result.expectedIncome).toBe(0);
      expect(result.investmentFloor).toBe(1500);
      expect(result.allowance).toBe(-1500);
      // The budget still *is* a share-of-income one, even in a month it couldn't resolve.
      expect(result.investmentIncomePct).toBe(20);
    });

    it("lets a per-month override win over the share of income", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 1500, incomePct: 20 }),
      ]);
      dao.listMonthlyTargetOverrides.mockResolvedValue([
        { budgetGroupId: "bg1", month: "2026-09", amount: 3000 },
      ]);

      const result = await useCase.execute(userId, "2026-09");

      expect(result.investmentFloor).toBe(3000);
      expect(result.allowance).toBe(7000);
    });

    it("sums incomePct across budgets that use it and ignores the ones that don't", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 1000, incomePct: 15 }),
        budget({ id: "bg2", monthlyTarget: 1000, incomePct: 5.5 }),
        budget({ id: "bg3", monthlyTarget: 700 }),
        // A goal budget never contributes to the investment share, even with a value.
        budget({
          id: "bg4",
          monthlyTarget: 300,
          incomePct: 10,
          stretchTarget: 999,
          sourceType: "FUND_DEPOSITS",
        }),
      ]);

      const result = await useCase.execute(userId, "2026-09");

      expect(result.investmentIncomePct).toBe(20.5);
      expect(result.investmentFloor).toBe(1500 + 550 + 700);
      expect(result.goalTarget).toBe(1000); // 10% of 10000: resolution is per group, by source
      expect(result.stretchTarget).toBe(0);
    });

    it("reports no share when no budget uses one", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([budget({ id: "bg1", monthlyTarget: 1000 })]);

      const result = await useCase.execute(userId, "2026-09");

      expect(result.investmentIncomePct).toBeNull();
      expect(result.investmentFloor).toBe(1000);
    });
  });

  describe("stretch target", () => {
    it("reports zero stretch everywhere when no budget sets one", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([budget({ id: "bg1", monthlyTarget: 1000 })]);
      dao.sumInvestedByMonth.mockResolvedValue(inMonth(1500));

      const result = await useCase.execute(userId, "2026-09");

      expect(result.stretchTarget).toBe(0);
      expect(result.stretchInvested).toBe(500); // over-investing still shows as progress past the floor
      expect(result.stretchAffordable).toBe(0);
    });

    it("never claims the stretch off the top, only reports progress and what still fits", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000), variable(1000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 2000, stretchTarget: 1500 }),
        budget({ id: "bg2", monthlyTarget: 500, stretchTarget: 500 }),
      ]);
      dao.sumInvestedByMonth.mockResolvedValue(inMonth(2800));

      const result = await useCase.execute(userId, "2026-09");

      expect(result.investmentFloor).toBe(2500);
      expect(result.invested).toBe(2800);
      expect(result.investmentReserved).toBe(2800);
      // 10000 − 2800 reserved: the 2000 stretch is nowhere in here.
      expect(result.allowance).toBe(7200);
      expect(result.stillAvailable).toBe(6200);
      expect(result.stretchTarget).toBe(2000);
      expect(result.stretchInvested).toBe(300);
      expect(result.stretchAffordable).toBe(1700);
    });

    it("counts nothing toward the stretch while the floor itself is unmet", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 2000, stretchTarget: 1000 }),
      ]);
      dao.sumInvestedByMonth.mockResolvedValue(inMonth(1200));

      const result = await useCase.execute(userId, "2026-09");

      expect(result.stretchInvested).toBe(0);
      expect(result.stretchAffordable).toBe(1000);
    });

    it("clamps the affordable stretch to what is still available", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(5000), variable(2600)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 2000, stretchTarget: 1000 }),
      ]);

      const result = await useCase.execute(userId, "2026-09");

      expect(result.stillAvailable).toBe(400);
      expect(result.stretchAffordable).toBe(400);
    });

    it("reports nothing affordable once the month is overspent", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(5000), variable(3500)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 2000, stretchTarget: 1000 }),
      ]);

      const result = await useCase.execute(userId, "2026-09");

      expect(result.stillAvailable).toBe(-500);
      expect(result.stretchAffordable).toBe(0);
    });

    it("reports nothing affordable once the stretch is fully invested", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 2000, stretchTarget: 1000 }),
      ]);
      dao.sumInvestedByMonth.mockResolvedValue(inMonth(3400));

      const result = await useCase.execute(userId, "2026-09");

      expect(result.stretchInvested).toBe(1400);
      expect(result.stretchAffordable).toBe(0);
    });

    it("combines a share-of-income floor with a stretch", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([
        budget({ id: "bg1", monthlyTarget: 1000, incomePct: 20, stretchTarget: 2000 }),
      ]);
      dao.sumInvestedByMonth.mockResolvedValue(inMonth(2500));

      const result = await useCase.execute(userId, "2026-09");

      expect(result.investmentFloor).toBe(2000);
      expect(result.investmentReserved).toBe(2500);
      expect(result.allowance).toBe(7500);
      expect(result.stretchInvested).toBe(500);
      expect(result.stretchAffordable).toBe(1500);
    });
  });

  it("takes the safety margin as a share of income", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);

    const result = await useCase.execute(userId, "2026-09", 8);

    expect(result.safetyMarginPct).toBe(8);
    expect(result.safetyMargin).toBe(800);
    expect(result.allowance).toBe(9200);
  });

  it("separates card spend that has not left the account yet", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([
      income(10000),
      variable(1000, { creditCardId: "cc1", status: "PAID" }),
      variable(2900, { creditCardId: "cc1", status: "PLANNED" }),
      variable(400, { status: "PAID" }),
    ]);

    const result = await useCase.execute(userId, "2026-09");

    expect(result.variableSpent).toBe(4300);
    expect(result.variableOnCard).toBe(3900);
    expect(result.variableOnCardUnpaid).toBe(2900);
  });

  it("backsolves what each goal needs per month and whether the reserve covers it", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
    dao.listReservingBudgetGroups.mockResolvedValue([budget({ id: "bg1", monthlyTarget: 800 })]);
    dao.listGoalsWithDeadline.mockResolvedValue([
      {
        id: "f1",
        name: "Eurotrip",
        amount: 2000,
        targetAmount: 20000,
        deadline: new Date(Date.UTC(2027, 2, 1)), // 2027-03, 6 months out
        contributions: [
          { amount: 1000, isPlanned: false },
          { amount: 5000, isPlanned: true },
        ],
      },
    ]);

    const result = await useCase.execute(userId, "2026-09");

    expect(result.goals).toHaveLength(1);
    // Planned contributions don't count as money already put away.
    expect(result.goals[0]).toMatchObject({
      name: "Eurotrip",
      current: 3000,
      monthsRemaining: 6,
      requiredMonthly: 2833.33,
    });
    expect(result.goalsRequiredMonthly).toBe(2833.33);
    // 800 reserved against 2833.33 needed — the floor is far too low.
    expect(result.goalsCoverage).toBe(-2033.33);
  });

  it("puts the whole shortfall on one month once the deadline has passed", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
    dao.listGoalsWithDeadline.mockResolvedValue([
      {
        id: "f1",
        name: "Late",
        amount: 500,
        targetAmount: 1500,
        deadline: new Date(Date.UTC(2026, 5, 1)), // 2026-06, already past
        contributions: [],
      },
    ]);

    const result = await useCase.execute(userId, "2026-09");

    expect(result.goals[0]).toMatchObject({ monthsRemaining: 0, requiredMonthly: 1000 });
  });

  it("gives a past month no days left and no pace", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([
      txn({ type: "RECEIVABLE", amount: 1000, date: on("2020-01-10") }),
    ]);

    const result = await useCase.execute(userId, "2020-01");

    expect(result.daysRemaining).toBe(0);
    expect(result.dailyPace).toBeNull();
  });

  it("gives a future month its whole length and paces across it", async () => {
    dao.listUnlinkedTransactions.mockResolvedValue([
      txn({ type: "RECEIVABLE", amount: 3100, date: on("2099-01-10") }),
    ]);

    const result = await useCase.execute(userId, "2099-01");

    expect(result.daysRemaining).toBe(31);
    expect(result.dailyPace).toBe(100);
  });

  describe("several months at once", () => {
    it("answers every month asked for, in order", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([
        txn({ type: "RECEIVABLE", amount: 8000, date: on("2026-10-01") }),
        income(10000),
      ]);

      const results = await useCase.executeMany(userId, ["2026-09", "2026-10"]);

      expect(results.map((r) => r.month)).toEqual(["2026-09", "2026-10"]);
      expect(results[0]!.allowance).toBe(10000);
      expect(results[1]!.allowance).toBe(8000);
    });

    it("reads every table once for all the months, not once per month", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(1000)]);

      await useCase.executeMany(userId, ["2026-09", "2026-10", "2026-11"]);

      expect(dao.listReservingBudgetGroups).toHaveBeenCalledTimes(1);
      expect(dao.listGoalsWithDeadline).toHaveBeenCalledTimes(1);
      expect(dao.listMonthlyTargetOverrides).toHaveBeenCalledTimes(1);
      expect(dao.listMonthlyTargetOverrides).toHaveBeenCalledWith(userId, [
        "2026-09",
        "2026-10",
        "2026-11",
      ]);
      const ranges = [
        { start: on("2026-09-01"), end: new Date("2026-09-30T23:59:59.999Z") },
        { start: on("2026-10-01"), end: new Date("2026-10-31T23:59:59.999Z") },
        { start: on("2026-11-01"), end: new Date("2026-11-30T23:59:59.999Z") },
      ];
      expect(dao.listUnlinkedTransactions).toHaveBeenCalledTimes(1);
      expect(dao.listUnlinkedTransactions).toHaveBeenCalledWith(userId, ranges);
      expect(dao.sumInvestedByMonth).toHaveBeenCalledTimes(1);
      expect(dao.sumInvestedByMonth).toHaveBeenCalledWith(userId, ranges);
      expect(dao.sumGoalDepositsByMonth).toHaveBeenCalledTimes(1);
      expect(dao.sumGoalDepositsByMonth).toHaveBeenCalledWith(userId, ranges);
    });

    it("puts each row and each sum in its own UTC month, month-boundary days included", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([
        txn({ type: "RECEIVABLE", amount: 5000, date: on("2026-09-30") }),
        txn({ type: "RECEIVABLE", amount: 7000, date: on("2026-10-01") }),
        variable(100, { date: on("2026-10-31") }),
      ]);
      dao.sumInvestedByMonth.mockResolvedValue([
        { month: "2026-10", amount: 700 },
        { month: "2026-09", amount: 500 },
      ]);
      dao.sumGoalDepositsByMonth.mockResolvedValue(inMonth(250, "2026-10"));

      const [sep, oct] = await useCase.executeMany(userId, ["2026-09", "2026-10"]);

      expect(sep).toMatchObject({ expectedIncome: 5000, variableSpent: 0, invested: 500 });
      expect(sep!.goalDeposited).toBe(0);
      expect(oct).toMatchObject({
        expectedIncome: 7000,
        variableSpent: 100,
        invested: 700,
        goalDeposited: 250,
      });
    });

    it("starts the month reads without waiting for the budgets, goals and overrides", async () => {
      let releaseBudgets!: (rows: []) => void;
      dao.listReservingBudgetGroups.mockReturnValueOnce(
        new Promise((resolve) => {
          releaseBudgets = resolve;
        }),
      );

      const pending = useCase.executeMany(userId, ["2026-09", "2026-10"]);
      await Promise.resolve();

      expect(dao.listUnlinkedTransactions).toHaveBeenCalledTimes(1);
      expect(dao.sumInvestedByMonth).toHaveBeenCalledTimes(1);
      expect(dao.sumGoalDepositsByMonth).toHaveBeenCalledTimes(1);
      releaseBudgets([]);
      await expect(pending).resolves.toHaveLength(2);
    });

    it("applies each month's own target override", async () => {
      dao.listUnlinkedTransactions.mockResolvedValue([income(10000)]);
      dao.listReservingBudgetGroups.mockResolvedValue([budget({ id: "bg1", monthlyTarget: 2000 })]);
      dao.listMonthlyTargetOverrides.mockResolvedValue([
        { budgetGroupId: "bg1", month: "2026-10", amount: 5000 },
      ]);

      const results = await useCase.executeMany(userId, ["2026-09", "2026-10"]);

      // September falls back to the standing default; October uses its override.
      expect(results[0]!.investmentFloor).toBe(2000);
      expect(results[1]!.investmentFloor).toBe(5000);
    });

    it("asks the DAO nothing when given no months", async () => {
      const results = await useCase.executeMany(userId, []);

      expect(results).toEqual([]);
      expect(dao.listReservingBudgetGroups).not.toHaveBeenCalled();
      expect(dao.listUnlinkedTransactions).not.toHaveBeenCalled();
    });
  });

  it("reports no spent share when nothing is left to spend", async () => {
    const result = await useCase.execute(userId, "2026-09");

    expect(result.allowance).toBe(0);
    expect(result.spentPct).toBeNull();
  });
});
