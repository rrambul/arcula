import { round2 } from "@arcula/shared-utils";
import type {
  TrendInvestmentRow,
  TrendLinkedRow,
  TrendTransactionRow,
} from "./daos/trend-summary.dao.interface";

export interface MonthTrendItem {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  totalInvestments: number;
  plannedInvestments: number;
  balance: number;
  plannedExpenses: number;
  realizedExpenses: number;
  plannedIncome: number;
  realizedIncome: number;
  /**
   * The money the month's investments, aportes and goal deposits take out of
   * the account, less what its resgates bring back (their linked
   * transactions, planned ones included). Income and expenses above leave
   * these rows out, so `balance - movedToSavings` is the monthly summary's
   * balance: what is left in the account.
   */
  movedToSavings: number;
}

/** One month's rows, already narrowed to that month. */
export interface TrendMonthRows {
  transactions: TrendTransactionRow[];
  investments: TrendInvestmentRow[];
  aportes: TrendInvestmentRow[];
  /** The linked transactions dated in the month. Optional: none when left out. */
  linked?: TrendLinkedRow[];
}

/** Tallies one month of the trend from the rows dated in it. */
export function tallyTrendMonth(
  month: string,
  { transactions, investments, aportes, linked = [] }: TrendMonthRows,
): MonthTrendItem {
  let totalIncome = 0;
  let totalExpenses = 0;
  let plannedExpenses = 0;
  let realizedExpenses = 0;
  let plannedIncome = 0;
  let realizedIncome = 0;
  for (const t of transactions) {
    const amount = t.amount;
    if (t.type === "RECEIVABLE") {
      totalIncome += amount;
      if (t.status === "RECEIVED") realizedIncome += amount;
      else if (t.status === "PLANNED") plannedIncome += amount;
    } else {
      totalExpenses += amount;
      if (t.status === "PAID") realizedExpenses += amount;
      else if (t.status === "PLANNED") plannedExpenses += amount;
    }
  }

  // Money applied to investments in the month = positions started this month
  // plus aportes made in it, split into realized (active) and planned.
  let totalInvestments = 0;
  let plannedInvestments = 0;
  for (const inv of investments) {
    if (inv.isPlanned) plannedInvestments += inv.amount;
    else totalInvestments += inv.amount;
  }
  for (const mv of aportes) {
    if (mv.isPlanned) plannedInvestments += mv.amount;
    else totalInvestments += mv.amount;
  }

  let movedToSavings = 0;
  for (const t of linked) {
    movedToSavings += t.type === "RECEIVABLE" ? -t.amount : t.amount;
  }

  return {
    month,
    totalIncome: round2(totalIncome),
    totalExpenses: round2(totalExpenses),
    totalInvestments: round2(totalInvestments),
    plannedInvestments: round2(plannedInvestments),
    balance: round2(totalIncome - totalExpenses),
    plannedExpenses: round2(plannedExpenses),
    realizedExpenses: round2(realizedExpenses),
    plannedIncome: round2(plannedIncome),
    realizedIncome: round2(realizedIncome),
    movedToSavings: round2(movedToSavings),
  };
}
