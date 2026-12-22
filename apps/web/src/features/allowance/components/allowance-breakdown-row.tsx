"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { cn } from "@/lib/utils";

interface AllowanceBreakdownRowProps {
  label: string;
  amount: number;
  note?: string;
  /** A line taken off the total above: shown with a minus sign. */
  negative?: boolean;
  /**
   * A line the ones above add up to: set apart by a rule and an "=", and a
   * negative result reads "R$ 400,00 short" in the negative colour, never with
   * the same minus sign as the lines taken off.
   */
  result?: boolean;
}

/** One line of the allowance arithmetic: a label, an optional note and the amount. */
export function AllowanceBreakdownRow({
  label,
  amount,
  note,
  negative = false,
  result = false,
}: AllowanceBreakdownRowProps) {
  const t = useTranslations("allowance");
  const short = result && amount < 0;

  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3",
        result && "border-t border-border pt-2 font-medium",
      )}
    >
      <dt className={cn("min-w-0", result ? "text-foreground" : "text-muted-foreground")}>
        {result && (
          <span aria-hidden className="mr-1.5 text-muted-foreground">
            =
          </span>
        )}
        <span className="truncate">{label}</span>
        {note && <span className="ml-1.5 text-xs text-muted-foreground">{note}</span>}
      </dt>
      <dd
        className={cn(
          "shrink-0 tabular-nums",
          !result && "text-muted-foreground",
          short && "text-negative",
        )}
      >
        {short ? (
          t("rowShort", { amount: formatCurrency(Math.abs(amount)) })
        ) : (
          <>
            {negative && amount > 0 ? "−" : ""}
            {formatCurrency(amount)}
          </>
        )}
      </dd>
    </div>
  );
}
