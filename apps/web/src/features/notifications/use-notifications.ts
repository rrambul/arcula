"use client";

import { useCallback, useMemo } from "react";
import { TransactionStatus } from "@arcula/shared-types";
import { useTransactions, useMonthlySummary } from "@/features/transactions";
import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";
import { UPCOMING_DAYS, upcomingBills, upcomingWindow, windowMonths } from "./lib/upcoming-bills";

export type NotificationSeverity = "danger" | "warning" | "info";

export interface AppNotification {
  id: string;
  severity: NotificationSeverity;
  /** i18n key under the `notifications` namespace */
  messageKey: string;
  /** interpolation values for the message */
  values: Record<string, string | number>;
  href: string;
  /**
   * Stable key used to remember dismissals. Encodes the notification's values,
   * so a dismissed alert re-appears when the underlying numbers change
   * (e.g. a new transaction goes overdue).
   */
  signature: string;
}

/** Cap stored dismissals so the list can't grow without bound. */
const MAX_STORED = 100;

const dismissedStore = createPersistedValue<string[]>({
  key: "pf:dismissed-notifications",
  initial: [],
  parse: (raw) => {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((s): s is string => typeof s === "string")
        : undefined;
    } catch {
      return undefined;
    }
  },
  serialize: (keys) => JSON.stringify(keys.slice(-MAX_STORED)),
});

export function useNotifications() {
  const [month, nextMonth] = windowMonths(upcomingWindow(new Date()));
  const { data: transactions } = useTransactions({ month });
  // Near a month's end the upcoming-bills window reaches into the next month,
  // whose rows the query above doesn't hold.
  const { data: nextMonthTransactions } = useTransactions(
    { month: nextMonth ?? month },
    { enabled: nextMonth !== undefined },
  );
  const { data: summary } = useMonthlySummary(month);

  // Starts empty so server and first client render agree, then hydrates
  // from localStorage after mount to avoid a hydration mismatch.
  const [dismissed, setDismissed] = usePersistedValue(dismissedStore);

  const all = useMemo<AppNotification[]>(() => {
    const items: Array<Omit<AppNotification, "signature">> = [];
    const txs = transactions ?? [];
    // Without a next month the second query shares the first one's key, so its
    // cached rows are this month's: adding them would count every bill twice.
    const laterTxs = nextMonth === undefined ? [] : (nextMonthTransactions ?? []);

    // Overdue transactions
    const overdue = txs.filter((t) => t.status === TransactionStatus.OVERDUE);
    if (overdue.length > 0) {
      items.push({
        id: "overdue",
        severity: "danger",
        messageKey: "overdue",
        values: { count: overdue.length },
        href: "/transactions",
      });
    }

    // Upcoming planned bills within the next 7 days
    const upcoming = upcomingBills([...txs, ...laterTxs], upcomingWindow(new Date()));
    if (upcoming.length > 0) {
      items.push({
        id: "upcoming",
        severity: "info",
        messageKey: "upcoming",
        values: { count: upcoming.length, days: UPCOMING_DAYS },
        href: "/transactions",
      });
    }

    // Budget group alerts
    for (const bg of summary?.budgetGroupSummary ?? []) {
      if (bg.monthlyTarget <= 0) continue;
      const pct = bg.actual / bg.monthlyTarget;
      if (bg.actual > bg.monthlyTarget) {
        items.push({
          id: `bg-over-${bg.budgetGroupId}`,
          severity: "danger",
          messageKey: "budgetOver",
          values: { name: bg.name },
          href: "/budget-groups",
        });
      } else if (pct >= 0.8) {
        items.push({
          id: `bg-near-${bg.budgetGroupId}`,
          severity: "warning",
          messageKey: "budgetNear",
          values: { name: bg.name, pct: Math.round(pct * 100) },
          href: "/budget-groups",
        });
      }
    }

    return items.map((n) => ({ ...n, signature: `${n.id}|${JSON.stringify(n.values)}` }));
  }, [transactions, nextMonthTransactions, nextMonth, summary]);

  const dismiss = useCallback(
    (signature: string) => {
      const prev = dismissedStore.getState().value;
      if (!prev.includes(signature)) setDismissed([...prev, signature]);
    },
    [setDismissed],
  );

  const notifications = useMemo(
    () => all.filter((n) => !dismissed.includes(n.signature)),
    [all, dismissed],
  );

  return { notifications, dismiss };
}
