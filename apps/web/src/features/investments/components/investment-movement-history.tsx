"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { InvestmentMovement } from "@arcula/shared-types";
import { IconChevronDown as ChevronDown } from "@tabler/icons-react";
import { useBatchUpdateMovements, useUpdateMovement } from "../api/use-investments";
import { changedMovementAmounts } from "../lib/investments";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { InvestmentMovementRow } from "./investment-movement-row";

/**
 * A position's collapsible movement ledger: confirm a planned movement on its
 * row, edit or delete one from its menu, or batch-edit every amount at once.
 */
export function InvestmentMovementHistory({
  investmentId,
  movements,
  onEditMovement,
  onDeleteMovement,
}: {
  investmentId: string;
  movements: InvestmentMovement[];
  onEditMovement: (movement: InvestmentMovement) => void;
  onDeleteMovement: (movement: InvestmentMovement) => void;
}) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const panelId = useId();
  const [showMovements, setShowMovements] = useState(false);
  // Inline batch-edit of movement amounts. `editingAmounts` is null when not
  // editing; otherwise it maps movement id -> raw input string (seeded from the
  // current amount). Tracking strings lets the user clear/retype freely.
  const [editingAmounts, setEditingAmounts] = useState<Record<string, string> | null>(null);
  const updateMovementMutation = useUpdateMovement();
  const batchUpdateMutation = useBatchUpdateMovements();
  // Only the row being confirmed waits for its request; the others stay usable.
  const pendingConfirmId = updateMovementMutation.isPending
    ? updateMovementMutation.variables.movementId
    : null;

  function handleConfirm(movement: InvestmentMovement) {
    updateMovementMutation.mutate(
      { investmentId, movementId: movement.id, data: { isPlanned: false } },
      { onSuccess: () => toast.success(t("movementConfirmed")) },
    );
  }

  // Enter batch-edit mode: expand the history and seed each input from the
  // movement's current amount.
  function startEditingAmounts() {
    setShowMovements(true);
    const seed: Record<string, string> = {};
    for (const m of movements) seed[m.id] = String(m.amount);
    setEditingAmounts(seed);
  }

  const changedAmountItems = changedMovementAmounts(movements, editingAmounts);

  async function handleSaveAmounts() {
    if (changedAmountItems.length === 0) return;
    try {
      await batchUpdateMutation.mutateAsync({
        investmentId,
        items: changedAmountItems,
      });
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    setEditingAmounts(null);
    toast.success(t("movementUpdated"));
  }

  const isEditingAmounts = editingAmounts !== null;

  return (
    <div className="border-t pt-2">
      <div className="flex min-h-9 items-center gap-1">
        <button
          type="button"
          aria-expanded={showMovements}
          aria-controls={panelId}
          className="-mx-1 flex min-h-9 flex-1 items-center justify-between gap-2 rounded-md px-1 text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setShowMovements(!showMovements)}
        >
          <span>
            {t("movementHistory")} ({movements.length})
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "h-4 w-4 shrink-0 motion-safe:transition-transform",
              showMovements && "rotate-180",
            )}
          />
        </button>
        {!isEditingAmounts && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 px-2 text-xs"
            onClick={startEditingAmounts}
          >
            {tc("editAmounts")}
          </Button>
        )}
      </div>
      {/* The panel stays in the DOM (hidden) so aria-controls always points at it. */}
      <div id={panelId} hidden={!showMovements}>
        {showMovements && (
          <>
            <ul className="mt-1 divide-y divide-border/60">
              {movements.map((m) => (
                <InvestmentMovementRow
                  key={m.id}
                  movement={m}
                  editedAmount={editingAmounts?.[m.id]}
                  onChangeAmount={(value) =>
                    setEditingAmounts((prev) => ({ ...(prev ?? {}), [m.id]: value }))
                  }
                  isConfirmPending={pendingConfirmId === m.id}
                  onConfirm={() => handleConfirm(m)}
                  onEdit={() => onEditMovement(m)}
                  onDelete={() => onDeleteMovement(m)}
                />
              ))}
            </ul>
            {isEditingAmounts && (
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 px-3 text-xs"
                  onClick={() => setEditingAmounts(null)}
                >
                  {tc("cancel")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 px-3 text-xs"
                  disabled={changedAmountItems.length === 0 || batchUpdateMutation.isPending}
                  onClick={handleSaveAmounts}
                >
                  {tc("saveChangesCount", { count: changedAmountItems.length })}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
