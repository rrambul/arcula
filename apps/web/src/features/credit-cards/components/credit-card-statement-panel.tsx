"use client";

import { useTranslations } from "next-intl";
import type { CreditCard, CreditCardStatement } from "@arcula/shared-types";
import { Skeleton } from "@/components/ui/skeleton";
import { CreditCardStatementSummary } from "./credit-card-statement-summary";
import { CreditCardLimitUsage } from "./credit-card-limit-usage";

/**
 * Under a card's tile: the statement closing in the selected month and how
 * much of the limit is used. Renders nothing for a card the statements don't
 * know yet (just created, before the refetch lands).
 */
export function CreditCardStatementPanel({
  card,
  statement,
  isLoading,
  isError,
}: {
  card: CreditCard;
  statement: CreditCardStatement | undefined;
  isLoading: boolean;
  isError: boolean;
}) {
  const t = useTranslations("creditCards");

  if (isLoading) return <Skeleton className="h-36 rounded-lg" />;
  if (isError) {
    return (
      <p className="rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">
        {t("statementLoadError")}
      </p>
    );
  }
  if (!statement) return null;

  return (
    <div className="rounded-lg border bg-card px-4 py-3 text-sm">
      <CreditCardStatementSummary statement={statement} />
      <div className="mt-3 border-t pt-3">
        <CreditCardLimitUsage
          creditLimit={card.creditLimit}
          usedLimit={statement.usedLimit}
          plannedPurchases={statement.plannedPurchases}
        />
      </div>
    </div>
  );
}
