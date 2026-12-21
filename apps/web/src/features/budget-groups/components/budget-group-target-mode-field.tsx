"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { TargetMode } from "../lib/budget-group-form";

/** An INVESTMENTS budget's target: a fixed amount or a share of the month's income. */
export function BudgetGroupTargetModeField({
  value,
  onChange,
}: {
  value: TargetMode;
  onChange: (mode: TargetMode) => void;
}) {
  const t = useTranslations("budgetGroups");

  return (
    <div className="space-y-2">
      <span className="text-sm font-medium leading-none">{t("formTargetMode")}</span>
      <div
        role="radiogroup"
        aria-label={t("formTargetMode")}
        className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1"
      >
        {(["fixed", "income"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value === mode}
            onClick={() => onChange(mode)}
            className={cn(
              "rounded-sm px-3 py-1.5 text-sm font-medium transition-colors",
              value === mode
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {mode === "fixed" ? t("targetModeFixed") : t("targetModeIncome")}
          </button>
        ))}
      </div>
    </div>
  );
}
