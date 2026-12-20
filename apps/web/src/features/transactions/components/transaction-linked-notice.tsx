"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Transaction } from "@arcula/shared-types";
import { IconInfoCircle as Info } from "@tabler/icons-react";
import { LINKED_SOURCE_HREF, linkedSource } from "../lib/transactions";
import { Button } from "@/components/ui/button";

const SOURCES = {
  investment: {
    hint: "linkedInvestmentHint",
    deleteHint: "linkedInvestmentDeleteHint",
    open: "openInvestments",
  },
  goal: { hint: "linkedGoalHint", deleteHint: "linkedGoalDeleteHint", open: "openGoals" },
} as const;

/**
 * Says, above the edit and delete dialogs, that an investment or a goal
 * deposit wrote this row, and links to where it should be changed: an edit
 * here alone leaves the row and its source apart. A delete only takes the row
 * out of the month; the source stays as it is.
 */
export function TransactionLinkedNotice({
  transaction,
  action = "edit",
}: {
  transaction: Transaction;
  action?: "edit" | "delete";
}) {
  const t = useTranslations("transactions");
  const source = linkedSource(transaction);
  if (!source) return null;
  const { hint, deleteHint, open } = SOURCES[source];
  const href = LINKED_SOURCE_HREF[source];

  return (
    <div
      role="note"
      className="flex flex-col gap-2 rounded-md border border-amber-500/40 bg-amber-50 px-3 py-2.5 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between dark:bg-amber-950/30 dark:text-amber-300"
    >
      <p className="flex items-start gap-2">
        <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="text-pretty">{t(action === "delete" ? deleteHint : hint)}</span>
      </p>
      <Button asChild variant="outline" size="sm" className="shrink-0 self-start sm:self-auto">
        <Link href={href}>{t(open)}</Link>
      </Button>
    </div>
  );
}
