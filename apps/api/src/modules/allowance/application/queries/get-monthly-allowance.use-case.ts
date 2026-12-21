import { Inject, Injectable } from "@nestjs/common";
import { getMonthRange, groupByUtcMonth, parseMonthString, toUtcMonth } from "@arcula/shared-utils";
import {
  MONTHLY_ALLOWANCE_DAO,
  type IMonthlyAllowanceDao,
  type MonthAmount,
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
   * come back in a single query. The month-scoped reads are one query per
   * table too, over every month's range at once, so the count of queries does
   * not grow with the months asked for (it was four more per month).
   *
   * The rows are bucketed with `toUtcMonth`, never `toMonthString`: dates are
   * date-only (UTC midnight) and `getMonthRange` builds each range in UTC, so a
   * local reading would put month-boundary rows in the wrong month. Each month
   * is keyed by its range's own UTC month, so the bucket is exactly the range.
   */
  async executeMany(
    userId: string,
    months: string[],
    safetyMarginPct = 0,
  ): Promise<MonthlyAllowanceResult[]> {
    if (months.length === 0) return [];

    const slots = months.map((month) => {
      const { year, month: m } = parseMonthString(month);
      const range = getMonthRange(year, m);
      return { month, range, key: toUtcMonth(range.start) };
    });
    const ranges = slots.map((slot) => slot.range);

    // The month-scoped reads don't depend on the budgets, goals or overrides,
    // so every query starts at once: one round trip instead of two.
    // The transaction an investment, an aporte, a resgate or a goal deposit
    // writes into the month is left out, income or expense: the money out is
    // claimed below through `invested` and `goalDeposited`, which read the
    // investments and the goals themselves, and money back from a resgate is
    // not income to size a share-of-income budget or the safety margin by.
    const [budgetGroups, goalFunds, targetOverrides, transactions, invested, goalDeposits] =
      await Promise.all([
        this.dao.listReservingBudgetGroups(userId),
        this.dao.listGoalsWithDeadline(userId),
        this.dao.listMonthlyTargetOverrides(userId, months),
        this.dao.listUnlinkedTransactions(userId, ranges),
        this.dao.sumInvestedByMonth(userId, ranges),
        this.dao.sumGoalDepositsByMonth(userId, ranges),
      ]);

    const overridesByMonth = groupOverridesByMonth(targetOverrides);
    const transactionsByMonth = groupByUtcMonth(transactions);
    const investedByMonth = amountsByMonth(invested);
    const depositedByMonth = amountsByMonth(goalDeposits);

    return slots.map(({ month, key }) => {
      // A month with no row moved no money: its sum is a real zero.
      const reads: MonthReads = {
        transactions: transactionsByMonth.get(key) ?? [],
        invested: investedByMonth.get(key) ?? 0,
        goalDeposited: depositedByMonth.get(key) ?? 0,
      };
      return computeMonthlyAllowance(month, safetyMarginPct, reads, {
        budgetGroups,
        goalFunds,
        overrides: overridesByMonth.get(month) ?? new Map<string, number>(),
      });
    });
  }
}

const amountsByMonth = (rows: readonly MonthAmount[]) =>
  new Map(rows.map((row) => [row.month, row.amount]));
