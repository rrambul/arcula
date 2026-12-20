import { round2 } from "@arcula/shared-utils";
import type { TrendInvestmentRow, TrendTransactionRow } from "./daos/trend-summary.dao.interface";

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
}

/** One month's rows, already narrowed to that month. */
export interface TrendMonthRows {
  transactions: TrendTransactionRow[];
  investments: TrendInvestmentRow[];
  aportes: TrendInvestmentRow[];
}

/** Tallies one month of the trend from the rows dated in it. */
export function tallyTrendMonth(
  month: string,
  { transactions, investments, aportes }: TrendMonthRows,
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
  };
}
