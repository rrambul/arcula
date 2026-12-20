"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { IconChevronDown as CaretDown } from "@tabler/icons-react";
import { Select } from "@/components/ui/select";
import { InfoHint } from "@/components/ui/info-hint";
import { cn } from "@/lib/utils";
import { endDayOptions } from "../lib/allowance-card";
import { MONTH_END, type PaceWindow } from "../lib/use-pace-end-day";
import { SAFETY_MARGINS, type SafetyMargin } from "../lib/use-safety-margin";

interface AllowanceControlsProps {
  breakdownOpen: boolean;
  onToggleBreakdown: () => void;
  /** The pace in effect; the end-day picker is hidden once the month is closed. */
  pace: PaceWindow | null;
  onEndDayChange: (day: number) => void;
  margin: SafetyMargin;
  onMarginChange: (pct: SafetyMargin) => void;
}

/** The row under the card body: the breakdown toggle, the pace end-day picker and the buffer picker. */
export function AllowanceControls({
  breakdownOpen,
  onToggleBreakdown,
  pace,
  onEndDayChange,
  margin,
  onMarginChange,
}: AllowanceControlsProps) {
  const t = useTranslations("allowance");
  const endDayId = useId();
  const marginId = useId();

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
      <button
        type="button"
        onClick={onToggleBreakdown}
        aria-expanded={breakdownOpen}
        className="-my-1.5 flex min-h-8 items-center gap-1.5 rounded-md py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span>{breakdownOpen ? t("breakdownHide") : t("breakdownShow")}</span>
        <CaretDown
          className={cn(
            "h-3.5 w-3.5 transition-transform duration-200",
            breakdownOpen && "rotate-180",
          )}
        />
      </button>

      <div className="flex flex-wrap items-center gap-3">
        {pace && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <label htmlFor={endDayId} className="whitespace-nowrap">
              {t("endDayLabel")}
            </label>
            <Select
              id={endDayId}
              className="h-8 w-auto py-0 text-xs"
              value={pace.endDay}
              onChange={(e) => onEndDayChange(Number(e.target.value))}
            >
              {endDayOptions(pace).map((day) => (
                <option key={day} value={day}>
                  {t("endDayOption", { day })}
                </option>
              ))}
              <option value={MONTH_END}>{t("endDayMonthEnd")}</option>
            </Select>
            <InfoHint label={t("endDayLabel")} text={t("endDayHint")} />
          </div>
        )}

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <label htmlFor={marginId} className="whitespace-nowrap">
            {t("marginLabel")}
          </label>
          <Select
            id={marginId}
            className="h-8 w-auto py-0 text-xs"
            value={margin}
            onChange={(e) => onMarginChange(Number(e.target.value) as SafetyMargin)}
          >
            {SAFETY_MARGINS.map((pct) => (
              <option key={pct} value={pct}>
                {pct === 0 ? t("marginNone") : `${pct}%`}
              </option>
            ))}
          </Select>
          <InfoHint label={t("marginLabel")} text={t("marginHint")} />
        </div>
      </div>
    </div>
  );
}
