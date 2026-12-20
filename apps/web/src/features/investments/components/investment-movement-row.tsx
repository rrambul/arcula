"use client";

import { useLocale, useTranslations } from "next-intl";
import type { InvestmentMovement } from "@arcula/shared-types";
import { MovementType } from "@arcula/shared-types";
import { formatDate } from "@arcula/shared-utils";
import {
  IconCoins as Coins,
  IconTrendingDown as TrendingDown,
  IconTrendingUp as TrendingUp,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { movementLabelKey } from "../lib/investments";
import { signedCurrency } from "../lib/returns";
import { InvestmentClockBadge } from "./investment-clock-badge";
import { InvestmentMovementMenu } from "./investment-movement-menu";

// Aporte adds to the position, resgate subtracts. Proventos/marcações (later
// phases) aren't writable here yet, so they fall back to the aporte styling.
function movementMeta(type: MovementType) {
  if (type === MovementType.RESGATE)
    return { sign: -1, color: "text-red-700 dark:text-red-400", Icon: TrendingDown };
  // Proventos are income received; they don't change the cost basis (handled
  // server-side), so the ledger shows them as a positive, distinctly-styled entry.
  if (type === MovementType.PROVENTO)
    return { sign: 1, color: "text-emerald-700 dark:text-emerald-400", Icon: Coins };
  return { sign: 1, color: "text-emerald-700 dark:text-emerald-400", Icon: TrendingUp };
}

/**
 * One movement: its type, day, a "Planned" chip until it happens, and its
 * signed amount. A planned one offers "Confirm" right on the row; edit and
 * delete sit in the row's menu. While amounts are being edited the amount is a field.
 */
export function InvestmentMovementRow({
  movement,
  editedAmount,
  onChangeAmount,
  isConfirmPending,
  onConfirm,
  onEdit,
  onDelete,
}: {
  movement: InvestmentMovement;
  /** The draft amount while the position's amounts are being edited, else undefined. */
  editedAmount: string | undefined;
  onChangeAmount: (value: string) => void;
  isConfirmPending: boolean;
  onConfirm: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const locale = useLocale();
  const meta = movementMeta(movement.type);
  const typeLabel = t(movementLabelKey(movement.type));
  const dateLabel = formatDate(new Date(movement.date), locale);
  const planned = movement.isPlanned;

  const editing = editedAmount !== undefined;

  return (
    <li className="py-1.5">
      <div className="flex items-center gap-2">
        <meta.Icon aria-hidden className={cn("h-4 w-4 shrink-0", meta.color)} />
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 text-xs">
          <span className="font-medium">{typeLabel}</span>
          <span className="tabular-nums text-muted-foreground">{dateLabel}</span>
        </div>
        {editing ? (
          <Input
            type="number"
            step="0.01"
            min="0"
            aria-label={t("movementAmountLabel", { type: typeLabel, date: dateLabel })}
            className="h-9 w-28 text-right text-sm tabular-nums"
            value={editedAmount}
            onChange={(e) => onChangeAmount(e.target.value)}
          />
        ) : (
          <>
            <span
              className={cn(
                "whitespace-nowrap text-sm font-medium tabular-nums",
                planned ? "font-normal text-muted-foreground" : meta.color,
              )}
            >
              {signedCurrency(meta.sign * movement.amount)}
            </span>
            <InvestmentMovementMenu
              typeLabel={typeLabel}
              dateLabel={dateLabel}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          </>
        )}
      </div>
      {/* A planned movement gets a second line: its chip, and "Confirm" once it happened. */}
      {planned && (
        <div className="mt-1 flex items-center justify-between gap-2 pl-6">
          <InvestmentClockBadge label={tc("planned")} />
          {!editing && (
            <Button
              variant="outline"
              size="sm"
              className="h-11 shrink-0 px-2.5 sm:h-8"
              disabled={isConfirmPending}
              aria-label={t("confirmMovementOf", { type: typeLabel, date: dateLabel })}
              onClick={onConfirm}
            >
              {t("confirmMovement")}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
