import { useMemo } from "react";
import {
  TransactionType,
  type Category,
  type MonthlySummary,
  type Transaction,
} from "@arcula/shared-types";
import { CHART_COLORS } from "@/components/charts/chart-utils";
import {
  categoryBreakdownRows,
  summaryBreakdownRows,
  type CategoryBreakdownRow,
} from "./category-breakdown";

interface DashboardBreakdown {
  expenseRows: CategoryBreakdownRow[];
  incomeRows: CategoryBreakdownRow[];
}

/** The dashboard's expense and income rows per category. */
export function useDashboardBreakdown(
  transactions: Transaction[] | undefined,
  categories: Category[] | undefined,
  summary: MonthlySummary | undefined,
): DashboardBreakdown {
  // One ranked row per category, realized split from scheduled. Until the
  // month's transactions load, the rows come from the summary's lumped totals
  // with the split left unknown rather than drawn as all paid.
  const categoriesById = useMemo(
    () =>
      new Map(
        (categories ?? []).map(
          (c) =>
            [c.id, { name: c.name, color: c.color }] as [
              string,
              { name: string; color: string | null },
            ],
        ),
      ),
    [categories],
  );
  const expenseRows = useMemo(
    () =>
      transactions
        ? categoryBreakdownRows(
            transactions,
            TransactionType.EXPENSE,
            categoriesById,
            CHART_COLORS.expense,
          )
        : summaryBreakdownRows(summary?.expensesByCategory ?? [], CHART_COLORS.expense),
    [transactions, categoriesById, summary],
  );
  const incomeRows = useMemo(
    () =>
      transactions
        ? categoryBreakdownRows(
            transactions,
            TransactionType.RECEIVABLE,
            categoriesById,
            CHART_COLORS.income,
          )
        : summaryBreakdownRows(summary?.receivablesByCategory ?? [], CHART_COLORS.income),
    [transactions, categoriesById, summary],
  );
  return { expenseRows, incomeRows };
}
