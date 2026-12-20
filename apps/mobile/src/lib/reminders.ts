import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import type {
  BudgetGroupSummary,
  CreditCard,
  Fund,
  MonthlySummary,
  Transaction,
} from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { computeFundProgress } from "./fund";

export interface Reminder {
  /** Stable id so the same bill/budget maps to one notification. */
  id: string;
  title: string;
  body: string;
  /** When the notification should fire; a past date means "as soon as possible". */
  date: Date;
}

const DAY = 1000 * 60 * 60 * 24;

/**
 * Bill reminders for expenses that are overdue or due within `windowDays`
 * (a week by default). Paid/received and far-future items are ignored. The
 * title leads with the bill's name so you can tell which account it is straight
 * from the notification banner, without opening the app to go looking.
 */
export function selectBillReminders(
  transactions: Transaction[],
  now: Date = new Date(),
  windowDays = 7,
): Reminder[] {
  const reminders: Reminder[] = [];
  for (const t of transactions) {
    if (t.type !== TransactionType.EXPENSE) continue;
    if (t.status !== TransactionStatus.PLANNED && t.status !== TransactionStatus.OVERDUE) continue;

    const due = new Date(t.date);
    const daysUntil = Math.ceil((due.getTime() - now.getTime()) / DAY);
    if (daysUntil > windowDays) continue;

    const overdue = t.status === TransactionStatus.OVERDUE || daysUntil < 0;
    const when = overdue
      ? "is overdue"
      : daysUntil <= 0
        ? "is due today"
        : daysUntil === 1
          ? "is due tomorrow"
          : `is due in ${daysUntil} days`;

    reminders.push({
      id: `bill-${t.id}`,
      title: `${t.title} ${when}`,
      body: formatCurrency(t.amount),
      date: overdue ? now : due,
    });
  }
  return reminders;
}

/** Alerts for budget groups whose spend has passed their monthly target. */
export function selectBudgetAlerts(
  groups: BudgetGroupSummary[],
  now: Date = new Date(),
): Reminder[] {
  return groups
    .filter((g) => g.monthlyTarget > 0 && g.actual > g.monthlyTarget)
    .map((g) => ({
      id: `budget-${g.budgetGroupId}`,
      title: "Over budget",
      body: `${g.name}: ${formatCurrency(g.actual)} of ${formatCurrency(g.monthlyTarget)}`,
      date: now,
    }));
}

/** Warns when a budget group is approaching its target (default ≥80%, not yet over). */
export function selectBudgetWarnings(
  groups: BudgetGroupSummary[],
  now: Date = new Date(),
  threshold = 0.8,
): Reminder[] {
  return groups
    .filter(
      (g) =>
        g.monthlyTarget > 0 &&
        g.actual >= g.monthlyTarget * threshold &&
        g.actual <= g.monthlyTarget,
    )
    .map((g) => ({
      id: `budget-warn-${g.budgetGroupId}`,
      title: "Approaching budget",
      body: `${g.name}: ${formatCurrency(g.actual)} of ${formatCurrency(g.monthlyTarget)} (${Math.round(
        (g.actual / g.monthlyTarget) * 100,
      )}%)`,
      date: now,
    }));
}

/**
 * Expected-income reminders for planned/overdue receivables due within the
 * window — the income counterpart to bill reminders.
 */
export function selectIncomeReminders(
  transactions: Transaction[],
  now: Date = new Date(),
  windowDays = 3,
): Reminder[] {
  const reminders: Reminder[] = [];
  for (const t of transactions) {
    if (t.type !== TransactionType.RECEIVABLE) continue;
    if (t.status !== TransactionStatus.PLANNED && t.status !== TransactionStatus.OVERDUE) continue;

    const due = new Date(t.date);
    const daysUntil = Math.ceil((due.getTime() - now.getTime()) / DAY);
    if (daysUntil > windowDays) continue;

    const when =
      daysUntil < 0
        ? "was expected"
        : daysUntil <= 0
          ? "is expected today"
          : `is expected in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`;

    reminders.push({
      id: `income-${t.id}`,
      title: "Expected income",
      body: `${t.title} (${formatCurrency(t.amount)}) ${when}`,
      date: daysUntil < 0 ? now : due,
    });
  }
  return reminders;
}

/**
 * Goal (savings) reminders: celebrate reached goals, and nudge goals whose
 * deadline falls within `windowDays` and isn't reached yet.
 */
export function selectGoalReminders(
  funds: Fund[],
  now: Date = new Date(),
  windowDays = 7,
): Reminder[] {
  const reminders: Reminder[] = [];
  for (const fund of funds) {
    if (fund.parentId != null || fund.targetAmount == null) continue;
    const { goalPct, reached, daysLeft } = computeFundProgress(fund, now);

    if (reached) {
      reminders.push({
        id: `goal-reached-${fund.id}`,
        title: "Goal reached 🎉",
        body: `You hit your "${fund.name}" goal of ${formatCurrency(fund.targetAmount)}!`,
        date: now,
      });
    } else if (daysLeft != null && daysLeft >= 0 && daysLeft <= windowDays) {
      reminders.push({
        id: `goal-deadline-${fund.id}`,
        title: "Goal deadline soon",
        body: `"${fund.name}" is ${goalPct ?? 0}% funded — ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`,
        date: now,
      });
    }
  }
  return reminders;
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/** The next occurrence of `dayOfMonth` on/after `now` (clamped to month length). */
function nextDayOfMonth(dayOfMonth: number, now: Date): Date {
  const lastOf = (y: number, monthIndex: number) => new Date(y, monthIndex + 1, 0).getDate();
  let y = now.getFullYear();
  let m = now.getMonth();
  if (now.getDate() > dayOfMonth) {
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return new Date(y, m, Math.min(dayOfMonth, lastOf(y, m)), 9, 0, 0);
}

/** Reminds when a credit card's payment due date is within `windowDays`. */
export function selectCardReminders(
  cards: CreditCard[],
  now: Date = new Date(),
  windowDays = 3,
): Reminder[] {
  const reminders: Reminder[] = [];
  for (const card of cards) {
    const due = nextDayOfMonth(card.dueDay, now);
    const daysUntil = Math.ceil((due.getTime() - now.getTime()) / DAY);
    if (daysUntil < 0 || daysUntil > windowDays) continue;
    const when =
      daysUntil <= 0 ? "is due today" : `is due in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`;
    reminders.push({
      id: `card-${card.id}`,
      title: "Credit card payment",
      body: `${card.name} ${when}`,
      date: due,
    });
  }
  return reminders;
}

/** End-of-month digest of the current month's totals (fires on the last day). */
export function selectMonthlyDigest(
  summary: MonthlySummary | undefined,
  now: Date = new Date(),
): Reminder[] {
  if (!summary) return [];
  const [y, m] = summary.month.split("-").map(Number);
  if (!y || !m) return [];
  if (summary.totalIncome === 0 && summary.totalExpenses === 0) return [];

  const lastDay = new Date(y, m, 0, 9, 0, 0); // day 0 of next month = last day of this one
  if (lastDay.getTime() < now.getTime()) return []; // don't fire for past months

  return [
    {
      id: `digest-${summary.month}`,
      title: "Your monthly summary",
      body: `Income ${formatCurrency(summary.totalIncome)} · Expenses ${formatCurrency(summary.totalExpenses)} · Balance ${formatCurrency(summary.balance)}`,
      date: lastDay,
    },
  ];
}

/** Alerts when the current month's spending has passed income (you're in the red). */
export function selectSpendingAlerts(
  summary: MonthlySummary | undefined,
  now: Date = new Date(),
): Reminder[] {
  if (!summary || summary.month !== monthKey(now)) return [];
  if (summary.balance >= 0) return [];
  return [
    {
      id: `balance-${summary.month}`,
      title: "Spending exceeds income",
      body: `You're ${formatCurrency(-summary.balance)} in the red this month`,
      date: now,
    },
  ];
}
