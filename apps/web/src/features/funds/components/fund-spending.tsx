"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import { useFundSpending } from "../api/use-funds";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FundDisclosure } from "./fund-disclosure";

/**
 * The transactions paid from a goal, from every month: where its "Spent"
 * figure comes from. Loaded the first time the section opens.
 */
export function FundSpending({
  fundId,
  isExpanded,
  onToggleExpanded,
}: {
  fundId: string;
  isExpanded: boolean;
  onToggleExpanded: () => void;
}) {
  const t = useTranslations("funds");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { data, isLoading, isError, refetch } = useFundSpending(fundId, isExpanded);

  return (
    <FundDisclosure
      label={t("spending")}
      count={data?.length}
      isExpanded={isExpanded}
      onToggle={onToggleExpanded}
    >
      {isLoading ? (
        <div className="space-y-2 py-2" aria-busy="true">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : isError ? (
        <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <span className="text-muted-foreground">{t("spendingError")}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={() => void refetch()}>
            {tc("tryAgain")}
          </Button>
        </div>
      ) : !data || data.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{t("spendingEmpty")}</p>
      ) : (
        <ul className="divide-y">
          {data.map((transaction) => (
            <li
              key={transaction.id}
              className="flex items-start justify-between gap-3 py-2 text-sm"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate">{transaction.title}</p>
                <p className="text-xs tabular-nums text-muted-foreground">
                  {formatDate(new Date(transaction.date), locale)}
                </p>
              </div>
              <span className="shrink-0 font-medium tabular-nums">
                {formatCurrency(transaction.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </FundDisclosure>
  );
}
