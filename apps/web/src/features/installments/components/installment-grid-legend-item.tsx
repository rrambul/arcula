"use client";

import { cn } from "@/lib/utils";

/** A swatch and its label in the timeline grid's legend. */
export function InstallmentGridLegendItem({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn("h-2.5 w-2.5 rounded-sm", swatch)} />
      {label}
    </span>
  );
}
