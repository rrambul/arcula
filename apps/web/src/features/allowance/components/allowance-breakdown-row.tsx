"use client";

import { formatCurrency } from "@arcula/shared-utils";
import { cn } from "@/lib/utils";

interface AllowanceBreakdownRowProps {
  label: string;
  amount: number;
  note?: string;
  negative?: boolean;
  total?: boolean;
}

/** One line of the allowance arithmetic: a label, an optional note and the amount. */
export function AllowanceBreakdownRow({
  label,
  amount,
  note,
  negative = false,
  total = false,
}: AllowanceBreakdownRowProps) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3",
        total && "border-t border-border pt-2 font-medium",
      )}
    >
      <dt className={cn("min-w-0", total ? "text-foreground" : "text-muted-foreground")}>
        <span className="truncate">{label}</span>
        {note && <span className="ml-1.5 text-xs text-muted-foreground">{note}</span>}
      </dt>
      <dd className={cn("shrink-0 tabular-nums", !total && "text-muted-foreground")}>
        {negative && amount > 0 ? "−" : ""}
        {formatCurrency(amount)}
      </dd>
    </div>
  );
}
