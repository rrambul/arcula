"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Investment } from "@arcula/shared-types";
import { formatDate, isStale } from "@arcula/shared-utils";
import { IconCircleCheck as CircleCheck, IconRefresh as RefreshValue } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signedMoney } from "@/lib/money-sign";
import { formatSignedPercent } from "../lib/format";
import { returnColor, returnGlyph } from "../lib/returns";
import { InvestmentClockBadge } from "./investment-clock-badge";
import type { InvestmentActionHandlers } from "./investment-actions-menu";

const BUTTON_CLASS = "h-11 shrink-0 px-3 sm:h-8";

/**
 * Where the position stands, with the one action that moves it on, always
 * visible: a planned position asks to be confirmed, an unmarked one to have
 * its value marked, and a marked one shows its return (the card's one shaded
 * block) with when it was last marked and a way to mark it again.
 */
export function InvestmentCardStatus({
  investment,
  actions,
}: {
  investment: Investment;
  actions: InvestmentActionHandlers;
}) {
  const t = useTranslations("investments");
  const locale = useLocale();

  const updateButton = (
    <Button
      variant="outline"
      size="sm"
      className={BUTTON_CLASS}
      onClick={() => actions.onUpdateValue(investment)}
    >
      <RefreshValue aria-hidden className="mr-1.5 h-4 w-4" />
      {t("updateValue")}
    </Button>
  );

  if (investment.isPlanned) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">{t("plannedStatusHint")}</p>
        <Button
          variant="outline"
          size="sm"
          className={BUTTON_CLASS}
          disabled={actions.pendingToggleId === investment.id}
          onClick={() => actions.onTogglePlanned(investment)}
        >
          <CircleCheck aria-hidden className="mr-1.5 h-4 w-4" />
          {t("confirmInvestment")}
        </Button>
      </div>
    );
  }

  if (investment.currentValue == null) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">{t("valueNotSetHint")}</p>
        {updateButton}
      </div>
    );
  }

  const returnAmount = investment.returnAmount ?? 0;
  return (
    <div className="space-y-2 rounded-md bg-muted/50 p-3">
      <div>
        <p className="text-xs text-muted-foreground">{t("returnLabel")}</p>
        {/* Each half keeps to one line, so the ▲ never drops above the amount. */}
        <p
          className={cn("text-xl font-bold leading-tight tabular-nums", returnColor(returnAmount))}
        >
          <span className="whitespace-nowrap">
            <span aria-hidden="true">{returnGlyph(returnAmount)}</span> {signedMoney(returnAmount)}
          </span>{" "}
          <span className="whitespace-nowrap text-sm font-semibold">
            ({formatSignedPercent(investment.returnPercent ?? 0, locale)})
          </span>
        </p>
        {investment.xirr != null && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("xirrLabel")}:{" "}
            <span className={cn("font-medium tabular-nums", returnColor(investment.xirr))}>
              {t("xirrPerYear", { rate: formatSignedPercent(investment.xirr, locale) })}
            </span>
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {investment.valueUpdatedAt && (
            <span>
              {t("updatedOn", { date: formatDate(new Date(investment.valueUpdatedAt), locale) })}
            </span>
          )}
          {isStale(investment.valueUpdatedAt) && <InvestmentClockBadge label={t("stalePill")} />}
        </div>
        {updateButton}
      </div>
    </div>
  );
}
