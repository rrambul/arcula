"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconTrendingUp as TrendingUp,
  IconTrendingDown as TrendingDown,
  IconCoins as Coins,
} from "@tabler/icons-react";
import { Card, CardContent } from "@/components/ui/card";

interface Props {
  currentTotal: number;
  newTotal: number;
  /** The amount typed so far (NaN while blank). */
  amount: number;
  isEditing: boolean;
  isPlanned: boolean | undefined;
  isWithdrawal: boolean;
  isProvento: boolean;
}

/** The movement form's preview: the position's total now and after the movement. */
export function MovementPreviewCard({
  currentTotal,
  newTotal,
  amount,
  isEditing,
  isPlanned,
  isWithdrawal,
  isProvento,
}: Props) {
  const t = useTranslations("investments");
  return (
    <Card
      className="border-dashed bg-blue-50/50 dark:bg-blue-950/20"
      role="status"
      aria-live="polite"
    >
      <CardContent className="flex items-center justify-between p-3">
        <div>
          <p className="text-xs text-muted-foreground">{t("currentTotal")}</p>
          <p className="text-sm font-semibold tabular-nums">{formatCurrency(currentTotal)}</p>
        </div>
        {!isEditing && !isPlanned && amount > 0 && !isProvento && (
          <>
            {isWithdrawal ? (
              <TrendingDown aria-hidden className="h-4 w-4 text-red-700 dark:text-red-400" />
            ) : (
              <TrendingUp aria-hidden className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            )}
            <div>
              <p className="text-xs text-muted-foreground">{t("newTotal")}</p>
              <p
                className={`text-sm font-semibold tabular-nums ${isWithdrawal ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}
              >
                {formatCurrency(newTotal)}
              </p>
            </div>
          </>
        )}
        {!isEditing && amount > 0 && isProvento && (
          <div className="flex items-center gap-2">
            <Coins aria-hidden className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <p className="max-w-[12rem] text-xs text-muted-foreground">{t("proventoHint")}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
