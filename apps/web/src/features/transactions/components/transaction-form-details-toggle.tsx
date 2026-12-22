"use client";

import { useTranslations } from "next-intl";
import { IconChevronDown as ChevronDown } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/**
 * The "More details" disclosure: card, notes, tags, goal, repeat and status
 * fold under it. Closed, it names the status the transaction will be saved
 * with, since that is no longer on screen.
 */
export function TransactionFormDetailsToggle({
  open,
  onToggle,
  statusLabel,
  controls,
}: {
  open: boolean;
  onToggle: () => void;
  statusLabel: string;
  /** The id of the region it shows and hides. */
  controls: string;
}) {
  const t = useTranslations("transactions");

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={controls}
      className="flex min-h-10 w-full items-center gap-2 rounded-md text-left text-sm font-medium text-foreground hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <ChevronDown
        aria-hidden
        className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")}
      />
      <span>{open ? t("fewerDetails") : t("moreDetails")}</span>
      {!open && <span className="truncate font-normal text-muted-foreground">· {statusLabel}</span>}
    </button>
  );
}
