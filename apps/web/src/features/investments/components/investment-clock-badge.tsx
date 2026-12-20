"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { IconClock as Clock } from "@tabler/icons-react";

/**
 * The clock pill for "not yet" states: a planned position, a planned movement,
 * a stale mark. One size, 12px: the 10px one was below what reads on a phone.
 */
export function InvestmentClockBadge({ label, className }: { label: string; className?: string }) {
  return (
    <Badge variant="secondary" className={cn("gap-1 text-xs font-normal", className)}>
      <Clock aria-hidden className="h-3 w-3" />
      {label}
    </Badge>
  );
}
