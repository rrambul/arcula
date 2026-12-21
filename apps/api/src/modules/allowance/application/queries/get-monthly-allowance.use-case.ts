import { Inject, Injectable } from "@nestjs/common";
import { getMonthRange, parseMonthString } from "@arcula/shared-utils";
import {
  MONTHLY_ALLOWANCE_DAO,
  type IMonthlyAllowanceDao,
} from "../daos/monthly-allowance.dao.interface";
import {
  computeMonthlyAllowance,
  groupOverridesByMonth,
  type MonthReads,
} from "../allowance-calculation";
import type { MonthlyAllowanceResult } from "../allowance-result";

export type { AllowanceGoal, MonthlyAllowanceResult } from "../allowance-result";

@Injectable()
export class GetMonthlyAllowanceUseCase {
  constructor(
    @Inject(MONTHLY_ALLOWANCE_DAO)
    private readonly dao: IMonthlyAllowanceDao,
  ) {}

  async execute(
    userId: string,
    month: string,
    safetyMarginPct = 0,
  ): Promise<MonthlyAllowanceResult> {
    const [result] = await this.executeMany(userId, [month], safetyMarginPct);
    if (!result) throw new Error(`No allowance was computed for ${month}`);
    return result;
  }

  /**
   * Several months at once. The wishlist asks "does this fit?" for every month
   * it lists, which is a dozen months for a real list — one request per month
   * would fan out into a dozen round trips, each redoing the same two lookups.
   * Budgets and goals don't vary by month, and the per-month target overrides
   * come back in a single query, so only the three genuinely month-scoped
   * queries repeat.
   *
   * Transactions stay a per-month range query on purpose: `getMonthRange` works
   * in UTC while `toMonthString` is local, so bucketing one wide result set by
   * month in memory would put month-boundary rows in the wrong month.
   */
  async executeMany(
    userId: string,
    months: string[],
    safetyMarginPct = 0,
  ): Promise<MonthlyAllowanceResult[]> {
    if (months.length === 0) return [];

    // The month-scoped reads don't depend on the budgets, goals or overrides,
    // so every query starts at once: one round trip instead of two.
    const [[budgetGroups, goalFunds, targetOverrides], monthReads] = await Promise.all([
      Promise.all([
        this.dao.listReservingBudgetGroups(userId),
        this.dao.listGoalsWithDeadline(userId),
        this.dao.listMonthlyTargetOverrides(userId, months),
      ]),
      Promise.all(
        months.map((month) => this.readMonth(userId, month).then((reads) => ({ month, reads }))),
      ),
    ]);

    const overridesByMonth = groupOverridesByMonth(targetOverrides);

    return monthReads.map(({ month, reads }) =>
      computeMonthlyAllowance(month, safetyMarginPct, reads, {
        budgetGroups,
        goalFunds,
        overrides: overridesByMonth.get(month) ?? new Map<string, number>(),
      }),
    );
  }

  private async readMonth(userId: string, month: string): Promise<MonthReads> {
    const { year, month: m } = parseMonthString(month);
    const range = getMonthRange(year, m);

    // The transaction an investment, an aporte, a resgate or a goal deposit
    // writes into the month is left out, income or expense: the money out is
    // claimed below through `invested` and `goalDeposited`, which read the
    // investments and the goals themselves, and money back from a resgate is
    // not income to size a share-of-income budget or the safety margin by.
    const [transactions, invested, goalDeposited] = await Promise.all([
      this.dao.listUnlinkedTransactions(userId, range),
      this.dao.sumInvested(userId, range),
      this.dao.sumGoalDeposits(userId, range),
    ]);
    return { transactions, invested, goalDeposited };
  }
}
