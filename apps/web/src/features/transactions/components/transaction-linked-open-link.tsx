"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Transaction } from "@arcula/shared-types";
import { IconArrowUpRight as ArrowUpRight } from "@tabler/icons-react";
import { LINKED_SOURCE_HREF, linkedSource } from "../lib/transactions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LABEL = { investment: "openInInvestments", goal: "openInGoals" } as const;

/**
 * Stands in for a linked row's edit action: an investment or a goal deposit
 * wrote the row, and a change made to the row alone would leave the two apart,
 * so the row points to where its source is changed. Deleting it stays possible:
 * that only takes the row out of the month.
 * Renders nothing for a row typed here.
 */
export function TransactionLinkedOpenLink({
  transaction: tx,
  className,
}: {
  transaction: Transaction;
  className?: string;
}) {
  const t = useTranslations("transactions");
  const source = linkedSource(tx);
  if (!source) return null;
  const label = t(LABEL[source]);

  return (
    <Button
      asChild
      variant="ghost"
      size="sm"
      className={cn("min-h-11 gap-1 px-2 text-xs sm:min-h-0", className)}
    >
      <Link href={LINKED_SOURCE_HREF[source]} aria-label={`${label}: ${tx.title}`}>
        {label}
        <ArrowUpRight aria-hidden className="h-3.5 w-3.5 shrink-0" />
      </Link>
    </Button>
  );
}
