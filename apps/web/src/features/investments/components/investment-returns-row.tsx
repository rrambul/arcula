"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, investmentTargetProgress } from "@arcula/shared-utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { signedMoney } from "@/lib/money-sign";
import { formatPercent, formatSignedPercent } from "../lib/format";
import type { ReturnsRow } from "../lib/investments";
import { returnColor, returnGlyph } from "../lib/returns";
import { InvestmentClockBadge } from "./investment-clock-badge";
import { InvestmentActionsMenu, type InvestmentActionHandlers } from "./investment-actions-menu";

const CELL = "px-3 py-2";

/**
 * One position in the returns table. A position not yet marked shows "—"
 * for its value and return, with the button that marks it; a planned one
 * says so under its name.
 */
export function InvestmentReturnsRow({
  row,
  actions,
}: {
  row: ReturnsRow;
  actions: InvestmentActionHandlers;
}) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { investment } = row;
  const target = investmentTargetProgress(investment);

  return (
    <tr className="border-b transition-colors last:border-0 hover:bg-muted/40">
      <td className={cn(CELL, "font-medium")}>
        <span className="line-clamp-2">{investment.name}</span>
        {investment.isPlanned && <InvestmentClockBadge label={tc("planned")} className="mt-1" />}
      </td>
      <td className={cn(CELL, "text-right tabular-nums")}>{formatCurrency(row.invested)}</td>
      <td className={cn(CELL, "text-right tabular-nums")}>
        {row.current != null ? (
          formatCurrency(row.current)
        ) : investment.isPlanned ? (
          "—"
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-9 px-2.5 text-xs"
            onClick={() => actions.onUpdateValue(investment)}
          >
            {t("updateValue")}
          </Button>
        )}
      </td>
      <td
        className={cn(
          CELL,
          "whitespace-nowrap text-right tabular-nums",
          row.returnAmount != null && returnColor(row.returnAmount),
        )}
      >
        {row.returnAmount != null ? (
          <>
            <span aria-hidden="true">{returnGlyph(row.returnAmount)}</span>{" "}
            {signedMoney(row.returnAmount)}
            {/* No percent without money in: a position worth R$ 100 on R$ 0 is not "+0%". */}
            {row.returnPercent != null && (
              <>
                {" "}
                <span className="text-xs">({formatSignedPercent(row.returnPercent, locale)})</span>
              </>
            )}
          </>
        ) : (
          "—"
        )}
      </td>
      <td
        className={cn(
          CELL,
          "whitespace-nowrap text-right tabular-nums",
          row.xirr != null && returnColor(row.xirr),
        )}
      >
        {row.xirr != null ? formatSignedPercent(row.xirr, locale) : "—"}
      </td>
      <td className={cn(CELL, "text-right")}>
        {target ? (
          <div className="ml-auto w-32 space-y-1">
            <Progress
              value={target.percent}
              className="h-1.5"
              aria-label={t("targetProgress")}
              indicatorClassName={target.reached ? "bg-emerald-600" : undefined}
            />
            <span className="block text-xs tabular-nums text-muted-foreground">
              {formatPercent(target.percent / 100, locale, 0)}{" "}
              {t("ofTarget", { amount: formatCurrency(target.target) })}
            </span>
          </div>
        ) : (
          "—"
        )}
      </td>
      <td className="px-1 py-1 text-right">
        <InvestmentActionsMenu investment={investment} actions={actions} />
      </td>
    </tr>
  );
}
