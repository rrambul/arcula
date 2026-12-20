"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { IconPlus as Plus } from "@tabler/icons-react";
import { useInstallmentPurchases } from "../api/use-installments";
import { getInstallmentAmount } from "../lib/installments";
import { cardInstallmentTotals } from "../lib/installment-overview";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** Purchases listed under a card before "+ N more". */
const SHOWN = 3;

/**
 * What a card carries in installments, under its tile: what they take per
 * month and what is left, the purchases coming due first, and a button that
 * opens a new purchase already on this card. Says nothing when the purchases
 * failed to load: the section below the cards says so, once.
 */
export function CardInstallments({
  creditCardId,
  onCreate,
}: {
  creditCardId: string;
  onCreate: () => void;
}) {
  const t = useTranslations("installments");
  const { data: purchases, isLoading, isError } = useInstallmentPurchases();
  const totals = useMemo(
    () => cardInstallmentTotals(purchases ?? [], creditCardId),
    [purchases, creditCardId],
  );

  if (isLoading) return <Skeleton className="h-20 rounded-lg" />;
  if (isError) return null;

  const more = totals.active.length - SHOWN;

  return (
    <div className="rounded-lg border bg-card px-4 py-3 text-sm">
      {totals.active.length === 0 ? (
        <p className="text-muted-foreground">{t("cardNone")}</p>
      ) : (
        <>
          <p className="font-semibold tabular-nums">
            {t("cardPerMonth", { amount: formatCurrency(totals.perMonth) })}
          </p>
          <p className="text-xs tabular-nums text-muted-foreground">
            {t("cardRemaining", { amount: formatCurrency(totals.remaining) })}
          </p>
          <ul className="mt-2 space-y-1">
            {totals.active.slice(0, SHOWN).map((p) => (
              <li key={p.id} className="flex items-baseline justify-between gap-3">
                <span className="truncate">{p.title}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {p.paidCount}/{p.numInstallments} · {formatCurrency(getInstallmentAmount(p))}
                  {t("perMonthShort")}
                </span>
              </li>
            ))}
          </ul>
          {more > 0 && (
            <Link
              href="/installments"
              className="mt-1 inline-block text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("moreActiveInstallments", { count: more })}
            </Link>
          )}
        </>
      )}
      <Button variant="ghost" size="sm" className="-ml-3 mt-1 h-9" onClick={onCreate}>
        <Plus aria-hidden className="mr-1.5 h-4 w-4" />
        {t("newInstallment")}
      </Button>
    </div>
  );
}
