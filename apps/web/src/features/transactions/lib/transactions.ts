import type {
  Category,
  CreditCardStatement,
  MonthlySummary,
  Transaction,
} from "@arcula/shared-types";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { formatDate, toUtcMonth } from "@arcula/shared-utils";
import { moneyOut, signedMoney } from "@/lib/money-sign";
import type { MonthlyReportRow } from "./monthly-report";

/** Derivations shared by the transaction list views (grouped list, table, exports). */

export type StatusVariant =
  "default" | "success" | "warning" | "destructive" | "secondary" | "outline";

export const STATUS_VARIANT: Record<TransactionStatus, StatusVariant> = {
  [TransactionStatus.PLANNED]: "secondary",
  [TransactionStatus.PAID]: "success",
  [TransactionStatus.RECEIVED]: "success",
  [TransactionStatus.OVERDUE]: "destructive",
};

/** Every status, in the order the status filter lists them. */
export const TRANSACTION_STATUSES: TransactionStatus[] = [
  TransactionStatus.PLANNED,
  TransactionStatus.PAID,
  TransactionStatus.RECEIVED,
  TransactionStatus.OVERDUE,
];

/**
 * The statuses a transaction of this type can have, in filter order: an
 * expense is paid, never received; income is received, never paid.
 */
export function statusesForType(type: TransactionType): TransactionStatus[] {
  const done = getDoneStatus(type);
  return TRANSACTION_STATUSES.filter(
    (status) =>
      status === done ||
      (status !== TransactionStatus.PAID && status !== TransactionStatus.RECEIVED),
  );
}

/**
 * Whether a row can be marked paid/received from the list. A parcela of a
 * purchase the user is only considering never can: the API refuses it until the
 * purchase is confirmed.
 */
export function canMarkDone(tx: Transaction): boolean {
  if (tx.installmentIsPlanned) return false;
  return tx.status === TransactionStatus.PLANNED || tx.status === TransactionStatus.OVERDUE;
}

/**
 * What wrote a row into the month, when it was not typed here: an investment
 * (its opening amount, an aporte or a resgate) or a deposit into a goal. Such
 * a row follows its source; changing it here alone leaves the two apart.
 */
export function linkedSource(
  tx: Pick<Transaction, "investmentId" | "investmentMovementId" | "fundContributionId">,
): "investment" | "goal" | null {
  if (tx.investmentId || tx.investmentMovementId) return "investment";
  if (tx.fundContributionId) return "goal";
  return null;
}

/**
 * Where a linked row's source lives, and the only place it should be changed
 * or deleted: the row follows its investment or goal deposit, never the other
 * way round.
 */
export const LINKED_SOURCE_HREF = {
  investment: "/investments",
  goal: "/funds",
} as const satisfies Record<NonNullable<ReturnType<typeof linkedSource>>, string>;

// 700 on light backgrounds: the 600 shades fall under 4.5:1 on white and on
// the muted group headers.
export const INCOME_TONE = "text-positive";
/** Red, for what is wrong: a late row or a balance below zero. Never for spending as such. */
export const ALERT_TONE = "text-negative";

/**
 * Text color for a row's amount. The sign already says whether money went
 * out or came in, so most amounts read plain, in ink: red is kept for what is
 * late, green for income that has arrived. A paid bill is not a problem.
 */
export function rowAmountTone(tx: Pick<Transaction, "type" | "status">): string {
  if (tx.status === TransactionStatus.OVERDUE) return ALERT_TONE;
  if (tx.type === TransactionType.RECEIVABLE && tx.status === TransactionStatus.RECEIVED) {
    return INCOME_TONE;
  }
  return "";
}

/** A row's amount with its direction: "−R$ 80,00" for an expense, "+R$ 80,00" for income. */
export function rowAmountLabel(tx: Pick<Transaction, "type" | "amount">): string {
  return tx.type === TransactionType.RECEIVABLE ? signedMoney(tx.amount) : moneyOut(tx.amount);
}

/** The status a transaction moves to once it's settled: received for income, paid otherwise. */
export function getDoneStatus(type: TransactionType): TransactionStatus {
  return type === TransactionType.RECEIVABLE ? TransactionStatus.RECEIVED : TransactionStatus.PAID;
}

// Next month as a YYYY-MM string. December rolls over to January of the next year.
export function getNextMonth(month: string): string {
  const [y, mo] = month.split("-").map(Number) as [number, number];
  return toUtcMonth(new Date(Date.UTC(y, mo, 1)));
}

// Previous month as a YYYY-MM string. January rolls back to December of the year before.
export function getPreviousMonth(month: string): string {
  const [y, mo] = month.split("-").map(Number) as [number, number];
  return toUtcMonth(new Date(Date.UTC(y, mo - 2, 1)));
}

/** The filter bar's values. "ALL" means the select isn't narrowing anything. */
export interface TransactionFilters {
  search: string;
  status: TransactionStatus | "ALL";
  categoryId: string;
  cardId: string;
}

export const NO_FILTERS: TransactionFilters = {
  search: "",
  status: "ALL",
  categoryId: "ALL",
  cardId: "ALL",
};

export function hasActiveFilters(filters: TransactionFilters): boolean {
  return (
    filters.search.trim() !== "" ||
    filters.status !== "ALL" ||
    filters.categoryId !== "ALL" ||
    filters.cardId !== "ALL"
  );
}

/** How many of the selects (category, status, card) narrow the list; the search is not one. */
export function activeSelectCount(filters: TransactionFilters): number {
  return [filters.categoryId, filters.status, filters.cardId].filter((v) => v !== "ALL").length;
}

/** Search matches title, description or any tag; the selects match exactly. */
export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionFilters,
): Transaction[] {
  let result = transactions;
  const term = filters.search.trim().toLowerCase();
  if (term) {
    result = result.filter(
      (tx) =>
        tx.title.toLowerCase().includes(term) ||
        (tx.description?.toLowerCase().includes(term) ?? false) ||
        tx.tags.some((tag) => tag.toLowerCase().includes(term)),
    );
  }
  if (filters.status !== "ALL") {
    result = result.filter((tx) => tx.status === filters.status);
  }
  if (filters.categoryId !== "ALL") {
    result = result.filter((tx) => tx.categoryId === filters.categoryId);
  }
  if (filters.cardId !== "ALL") {
    result = result.filter((tx) => tx.creditCardId === filters.cardId);
  }
  return result;
}

// Every still-unpaid expense on the selected card dated in the statement's cycle — the bill to pay.
export function getUnpaidCardTransactions(
  transactions: Transaction[],
  cardId: string,
  cycle: Pick<CreditCardStatement, "cycleStart" | "cycleEnd">,
): Transaction[] {
  if (cardId === "ALL") return [];
  return transactions.filter((tx) => {
    if (tx.creditCardId !== cardId || tx.type !== TransactionType.EXPENSE) return false;
    if (tx.status === TransactionStatus.PAID) return false;
    // Date-only values: ISO days compare in calendar order as strings.
    const day = new Date(tx.date).toISOString().slice(0, 10);
    return day >= cycle.cycleStart && day <= cycle.cycleEnd;
  });
}

export function sumAmounts(transactions: Transaction[]): number {
  return transactions.reduce((sum, tx) => sum + tx.amount, 0);
}

export interface OverdueTally {
  count: number;
  total: number;
}

/**
 * What the month still has to settle, from the summary's own split: every
 * expense not yet paid (scheduled or late) and every income not yet received.
 */
export function stillPending(pvr: MonthlySummary["plannedVsRealized"]): {
  toPay: number;
  toReceive: number;
} {
  return {
    toPay: pvr.plannedExpenses + pvr.overdueExpenses,
    toReceive: pvr.plannedIncome + pvr.overdueIncome,
  };
}

/** How many of the month's rows of one type are overdue, and what they add up to. */
export function overdueOf(transactions: Transaction[], type: TransactionType): OverdueTally {
  const overdue = transactions.filter(
    (tx) => tx.type === type && tx.status === TransactionStatus.OVERDUE,
  );
  return { count: overdue.length, total: sumAmounts(overdue) };
}

export interface CategoryGroup {
  categoryId: string;
  categoryName: string;
  color: string | null;
  total: number;
  transactions: Transaction[];
}

/** Transactions bucketed by category, biggest total first. */
export function groupByCategory(
  transactions: Transaction[],
  categoryMap: Map<string, Category>,
  uncategorizedLabel: string,
): CategoryGroup[] {
  if (!transactions.length) return [];

  const groups = new Map<string, CategoryGroup>();

  for (const tx of transactions) {
    const cat = categoryMap.get(tx.categoryId);
    const key = tx.categoryId || "uncategorized";

    let group = groups.get(key);
    if (!group) {
      group = {
        categoryId: key,
        categoryName: cat?.name ?? uncategorizedLabel,
        color: cat?.color ?? null,
        total: 0,
        transactions: [],
      };
      groups.set(key, group);
    }

    group.total += tx.amount;
    group.transactions.push(tx);
  }

  return Array.from(groups.values()).sort((a, b) => b.total - a.total);
}

/** One transaction as a row of the CSV/PDF exports, with every label already translated. */
export function toReportRow(
  tx: Transaction,
  labels: {
    categoryMap: Map<string, Category>;
    uncategorized: string;
    type: Record<TransactionType, string>;
    status: Record<TransactionStatus, string>;
  },
): MonthlyReportRow {
  return {
    date: formatDate(new Date(tx.date)),
    title: tx.title,
    category: labels.categoryMap.get(tx.categoryId)?.name ?? labels.uncategorized,
    type: labels.type[tx.type],
    status: labels.status[tx.status],
    amount: tx.amount,
    kind: tx.type === TransactionType.RECEIVABLE ? "income" : "expense",
    settled: tx.status === getDoneStatus(tx.type),
    overdue: tx.status === TransactionStatus.OVERDUE,
    linked: linkedSource(tx) !== null,
  };
}
