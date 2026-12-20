"use client";

import { useId, type ReactNode } from "react";
import { IconChevronDown as ChevronDown } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/**
 * One collapsible section of a goal card (contribution history, installment
 * purchases, spending): the same row, chevron and ARIA wiring for each, with
 * an optional action beside the toggle while it is open.
 */
export function FundDisclosure({
  label,
  count,
  isExpanded,
  onToggle,
  action,
  children,
}: {
  label: string;
  count?: number;
  isExpanded: boolean;
  onToggle: () => void;
  /** Shown next to the toggle while the section is open (e.g. "Edit amounts"). */
  action?: ReactNode;
  children: ReactNode;
}) {
  const panelId = useId();
  return (
    <div className="border-t pt-2">
      <div className="flex min-h-9 items-center gap-1">
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={panelId}
          className="-mx-1 flex min-h-9 flex-1 items-center justify-between gap-2 rounded-md px-1 text-left text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={onToggle}
        >
          <span>
            {label}
            {count != null && <span className="tabular-nums"> ({count})</span>}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "h-4 w-4 shrink-0 motion-safe:transition-transform",
              isExpanded && "rotate-180",
            )}
          />
        </button>
        {isExpanded && action}
      </div>
      {/* The panel stays in the DOM (hidden) so aria-controls always points at it. */}
      <div id={panelId} hidden={!isExpanded} className="mt-1">
        {isExpanded && children}
      </div>
    </div>
  );
}
