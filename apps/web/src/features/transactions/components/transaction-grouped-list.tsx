"use client";

import type { Transaction, TransactionStatus } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import type { CategoryGroup } from "../lib/transactions";
import { TransactionRow } from "./transaction-row";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { IconChevronRight as ChevronRight } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/** The month's transactions bucketed by category, each group collapsible. */
export function TransactionGroupedList({
  groups,
  collapsed,
  onToggle,
  statusLabel,
  pendingId,
  onEdit,
  onDelete,
  onMarkDone,
}: {
  groups: CategoryGroup[];
  collapsed: ReadonlySet<string>;
  onToggle: (categoryId: string) => void;
  statusLabel: Record<TransactionStatus, string>;
  /** The row whose mark-done request is in flight, if any. */
  pendingId: string | undefined;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  onMarkDone: (tx: Transaction) => void;
}) {
  return (
    <div className="space-y-3 motion-stagger">
      {groups.map((group) => {
        const isCollapsed = collapsed.has(group.categoryId);
        return (
          <div key={group.categoryId} className="rounded-lg border">
            <button
              type="button"
              aria-expanded={!isCollapsed}
              onClick={() => onToggle(group.categoryId)}
              className="flex w-full items-center justify-between gap-3 rounded-t-lg px-4 py-3 transition-colors hover:bg-muted/50"
            >
              <div className="flex min-w-0 items-center gap-3">
                <ChevronRight
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                    !isCollapsed && "rotate-90",
                  )}
                />
                {group.color && (
                  <span
                    aria-hidden
                    className="inline-block h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: group.color }}
                  />
                )}
                <span className="truncate text-sm font-semibold">{group.categoryName}</span>
                <Badge variant="outline" className="ml-1">
                  {group.transactions.length}
                </Badge>
              </div>
              <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
                {formatCurrency(group.total)}
              </span>
            </button>

            {!isCollapsed && (
              <div className="border-t">
                {group.transactions.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    transaction={tx}
                    statusLabel={statusLabel}
                    isUpdating={pendingId === tx.id}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onMarkDone={onMarkDone}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function TransactionGroupedListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="space-y-2 rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="space-y-2 pl-7">
            {Array.from({ length: 2 }).map((_, j) => (
              <div key={j} className="flex items-center justify-between">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
