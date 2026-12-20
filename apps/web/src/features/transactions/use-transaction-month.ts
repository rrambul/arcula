"use client";

import type { TransactionType } from "@arcula/shared-types";
import { useTransactions } from "./api/use-transactions";
import { useMonthlySummary } from "./api/use-summary";

/**
 * The transactions page's data for one month: the active tab's rows, every
 * row of the month (card bill, exports, status line) and the summary. Each
 * keeps the last month on screen while the next loads (`isPlaceholder`, which
 * the page dims). `loadFailed` is a failure with nothing to show, which must
 * never read as an empty month of zeros.
 */
export function useTransactionMonth(month: string, type: TransactionType) {
  const tabQuery = useTransactions({ month, type }, { keepPreviousMonth: true });
  const monthQuery = useTransactions({ month }, { keepPreviousMonth: true });
  const summaryQuery = useMonthlySummary(month);
  const queries = [tabQuery, monthQuery, summaryQuery];

  return {
    transactions: tabQuery.data,
    allMonthTransactions: monthQuery.data,
    summary: summaryQuery.data,
    loadFailed: queries.some((q) => q.isError && !q.data),
    error: queries.find((q) => q.isError)?.error,
    isPlaceholder: queries.some((q) => q.isPlaceholderData),
    retry: () => queries.forEach((q) => void q.refetch()),
  };
}
