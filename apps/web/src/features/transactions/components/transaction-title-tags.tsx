"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Transaction } from "@arcula/shared-types";
import { RecurrenceFrequency } from "@arcula/shared-types";
import {
  IconCalendarDollar as CalendarDollar,
  IconRepeat as Repeat,
  IconShoppingCartQuestion as CartQuestion,
  IconTrendingUp as TrendingUp,
  IconWallet as Wallet,
  type Icon,
} from "@tabler/icons-react";
import { linkedSource } from "../lib/transactions";
import { cn } from "@/lib/utils";

const TAG = "inline-flex items-center gap-1 text-xs text-muted-foreground";
const LINK_TAG = cn(
  TAG,
  "rounded underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
);

/**
 * The small labels after a row's title: how it repeats, what wrote it (an
 * investment or a goal deposit), and the installment purchase it belongs to,
 * linked to Parcelas. A parcela of a purchase still being considered says so,
 * since it is the reason the row has no "mark as paid".
 */
export function TransactionTitleTags({ transaction: tx }: { transaction: Transaction }) {
  const t = useTranslations("transactions");
  const source = linkedSource(tx);

  return (
    <>
      {tx.recurringGroupId && (
        <span className={TAG}>
          <Repeat aria-hidden className="h-3.5 w-3.5 shrink-0" />
          {tx.recurrenceFrequency === RecurrenceFrequency.YEARLY
            ? t("frequencyYearly")
            : t("frequencyMonthly")}
        </span>
      )}
      {source === "investment" && (
        <Tag icon={TrendingUp} label={t("linkedInvestment")} hint={t("linkedInvestmentHint")} />
      )}
      {source === "goal" && (
        <Tag icon={Wallet} label={t("linkedGoal")} hint={t("linkedGoalHint")} />
      )}
      {tx.installmentPurchaseId && (
        <Link
          href="/installments"
          className={cn(LINK_TAG, tx.installmentIsPlanned && "text-amber-700 dark:text-amber-400")}
          aria-label={t("openInstallment", { title: tx.title })}
        >
          {tx.installmentIsPlanned ? (
            <CartQuestion aria-hidden className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <CalendarDollar aria-hidden className="h-3.5 w-3.5 shrink-0" />
          )}
          {tx.installmentIsPlanned ? t("plannedPurchaseTag") : t("installmentTag")}
        </Link>
      )}
    </>
  );
}

function Tag({ icon: TagIcon, label, hint }: { icon: Icon; label: string; hint: string }) {
  return (
    <span className={TAG} title={hint}>
      <TagIcon aria-hidden className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}
