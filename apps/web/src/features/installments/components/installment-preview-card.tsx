"use client";

import { useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import { Card, CardContent } from "@/components/ui/card";
import {
  IconCalculator as Calculator,
  IconCalendarMonth as CalendarDays,
} from "@tabler/icons-react";

interface Props {
  numInstallments: number;
  installmentAmount: number;
  lastInstallmentAmount: number;
  lastDate: Date | null;
}

/** The installment form's live preview: the per-installment amount and the last date. */
export function InstallmentPreviewCard({
  numInstallments,
  installmentAmount,
  lastInstallmentAmount,
  lastDate,
}: Props) {
  const t = useTranslations("installments");
  return (
    <Card className="border-dashed bg-muted/30" role="status" aria-live="polite">
      <CardContent className="flex items-center gap-4 p-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400">
          <Calculator className="h-4 w-4" />
        </div>
        <div className="flex flex-1 flex-col gap-0.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{t("perInstallmentLabel")}:</span>
            <span className="font-semibold">
              {numInstallments}x {formatCurrency(installmentAmount)}
              {lastInstallmentAmount !== installmentAmount && (
                <span className="ml-1 font-normal text-muted-foreground">
                  ·{" "}
                  {t("lastInstallmentAmount", {
                    amount: formatCurrency(lastInstallmentAmount),
                  })}
                </span>
              )}
            </span>
          </div>
          {lastDate && !isNaN(lastDate.getTime()) && (
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-muted-foreground">
                <CalendarDays className="h-3 w-3" />
                {t("lastInstallmentLabel")}:
              </span>
              <span className="text-muted-foreground">{formatDate(lastDate)}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
