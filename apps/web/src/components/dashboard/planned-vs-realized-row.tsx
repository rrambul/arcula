"use client";

import type { ElementType } from "react";
import { useTranslations } from "next-intl";
import {
  IconCoin as CircleDollarSign,
  IconClock as Clock,
  IconAlertTriangle as AlertTriangle,
} from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { Progress } from "@/components/ui/progress";
import { realizedShare } from "@arcula/shared-utils";

export interface PlannedVsRealizedRowProps {
  label: string;
  icon: ElementType;
  planned: number;
  realized: number;
  overdue: number;
  progressColor: string;
  iconBg: string;
  iconColor: string;
}

export function PlannedVsRealizedRow({
  label,
  icon: Icon,
  planned,
  realized,
  overdue,
  progressColor,
  iconBg,
  iconColor,
}: PlannedVsRealizedRowProps) {
  const tc = useTranslations("common");
  const { total, realizedPct } = realizedShare(planned, realized, overdue);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
          <Icon aria-hidden className={`h-5 w-5 ${iconColor}`} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">{label}</span>
            <span className="text-sm font-bold tabular-nums">{formatCurrency(total)}</span>
          </div>
          {total > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <Progress
                value={realizedPct}
                className="flex-1 h-2"
                indicatorClassName={progressColor}
              />
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {realizedPct}%
              </span>
            </div>
          )}
        </div>
      </div>
      {total > 0 && (
        <div className="ml-13 grid grid-cols-3 gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="text-muted-foreground flex items-center gap-1">
              <CircleDollarSign className="h-3 w-3" />
              {tc("realized")}
            </p>
            <p className="font-semibold tabular-nums">{formatCurrency(realized)}</p>
          </div>
          <div className="space-y-0.5">
            <p className="text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {tc("planned")}
            </p>
            <p className="font-semibold tabular-nums">{formatCurrency(planned)}</p>
          </div>
          {overdue > 0 && (
            <div className="space-y-0.5">
              <p className="text-amber-700 dark:text-amber-400 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                {tc("overdue")}
              </p>
              <p className="font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                {formatCurrency(overdue)}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
