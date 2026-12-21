import { Inject, Injectable } from "@nestjs/common";
import { getMonthRange, parseMonthString, round2 } from "@arcula/shared-utils";
import {
  MONTHLY_SUMMARY_DAO,
  type IMonthlySummaryDao,
} from "../daos/monthly-summary.dao.interface";
import {
  aggregateTransactions,
  budgetGroupActuals,
  type BudgetGroupSummaryItem,
  type CategoryBreakdownItem,
  type PlannedVsRealized,
} from "../summary-aggregation";

export type {
  BudgetGroupSummaryItem,
  CategoryBreakdownItem,
  PlannedVsRealized,
} from "../summary-aggregation";

export interface MonthlySummaryResult {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  totalInvestments: number;
  balance: number;
  plannedVsRealized: PlannedVsRealized;
  expensesByCategory: CategoryBreakdownItem[];
  receivablesByCategory: CategoryBreakdownItem[];
  budgetGroupSummary: BudgetGroupSummaryItem[];
}

const roundTotal = (item: CategoryBreakdownItem): CategoryBreakdownItem => ({
  ...item,
  total: round2(item.total),
});

@Injectable()
export class GetMonthlySummaryUseCase {
  constructor(
    @Inject(MONTHLY_SUMMARY_DAO)
    private readonly dao: IMonthlySummaryDao,
  ) {}

  async execute(userId: string, month: string): Promise<MonthlySummaryResult> {
    const { year, month: m } = parseMonthString(month);
    const range = getMonthRange(year, m);

    // Transactions are read whole, the ones an investment or a goal deposit
    // wrote included: they are real money out of the month, so the balance
    // drops the way the account did. `totalInvestments` is a separate figure,
    // never added to the expenses here: money invested this month, new
    // positions plus aportes with planned ones left out — the same figure the
    // trend and the allowance report.
    // Amount put in this month, per budget: for investments, the initial
    // amount of assigned positions created this month plus APORTE movements on
    // assigned positions; for goals, deposits into assigned goals. Planned rows
    // are left out, as the allowance does: a budget is reached by money that
    // moved, not by an investment the user is only considering. The sums come
    // keyed by every budget group, so none of the reads waits for the groups:
    // every query starts at once.
    const [transactions, invested, budgetGroups, depositedByBudget, targetOverrides] =
      await Promise.all([
        this.dao.listTransactions(userId, range),
        this.dao.sumInvested(userId, range),
        this.dao.listBudgetGroups(userId),
        this.dao.sumGoalDepositsByBudgetGroup(userId, range),
        this.dao.listMonthlyTargetOverrides(userId, month),
      ]);
    const totalInvestments = invested.total;

    const totals = aggregateTransactions(transactions);
    const { plannedVsRealized } = totals;

    return {
      month,
      totalIncome: round2(totals.totalIncome),
      totalExpenses: round2(totals.totalExpenses),
      totalInvestments: round2(totalInvestments),
      balance: round2(totals.totalIncome - totals.totalExpenses),
      plannedVsRealized: {
        plannedExpenses: round2(plannedVsRealized.plannedExpenses),
        realizedExpenses: round2(plannedVsRealized.realizedExpenses),
        plannedIncome: round2(plannedVsRealized.plannedIncome),
        realizedIncome: round2(plannedVsRealized.realizedIncome),
        overdueExpenses: round2(plannedVsRealized.overdueExpenses),
        overdueIncome: round2(plannedVsRealized.overdueIncome),
      },
      expensesByCategory: totals.expensesByCategory.map(roundTotal),
      receivablesByCategory: totals.receivablesByCategory.map(roundTotal),
      budgetGroupSummary: budgetGroupActuals(budgetGroups, {
        expensesByCategory: totals.expensesByCategory,
        totalIncome: totals.totalIncome,
        investedByBudget: invested.byBudgetGroup,
        depositedByBudget,
        targetOverrides,
      }),
    };
  }
}
