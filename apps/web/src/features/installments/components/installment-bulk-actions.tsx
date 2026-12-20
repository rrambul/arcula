"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { TransactionStatus } from "@arcula/shared-types";
import type { Category, CreditCard } from "@arcula/shared-types";
import type { BulkUpdateInstallmentTransactionsInput } from "@arcula/shared-validators";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  IconCircleCheck as CheckCircle,
  IconArrowBackUp as Undo,
  IconTrash as Trash2,
} from "@tabler/icons-react";

/** The toast shown after a bulk change, by what the change was. */
export type BulkActionMessage =
  "bulkMarkedPaid" | "bulkMarkedUnpaid" | "bulkRecategorized" | "bulkMovedToCard";

interface InstallmentBulkActionsProps {
  /** Nothing selected, or a change in flight. */
  disabled: boolean;
  /** A planned purchase's parcelas can't be paid until it's confirmed, so the status buttons are hidden. */
  isPlanned: boolean;
  expenseCategories: Category[];
  creditCards: CreditCard[] | undefined;
  onApply: (
    patch: BulkUpdateInstallmentTransactionsInput["patch"],
    message: BulkActionMessage,
  ) => void;
  onDelete: () => void;
}

/**
 * Bulk actions. Disabled until something is selected, so the buttons
 * never imply they act on the whole plan.
 */
export function InstallmentBulkActions({
  disabled,
  isPlanned,
  expenseCategories,
  creditCards,
  onApply,
  onDelete,
}: InstallmentBulkActionsProps) {
  const t = useTranslations("installments");
  // Chosen first, applied on the button: a closed native select fires a change
  // per arrow key on Windows and ChromeOS, which used to recategorize or move
  // the selection once per step.
  const [{ categoryId, cardId }, setChoice] = useState({ categoryId: "", cardId: "" });

  return (
    <fieldset disabled={disabled} className="space-y-3 rounded-lg border p-3 disabled:opacity-60">
      <legend className="px-1 text-xs font-medium text-muted-foreground">{t("bulkActions")}</legend>

      <div className="flex flex-wrap gap-2">
        {!isPlanned && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApply({ status: TransactionStatus.PAID }, "bulkMarkedPaid")}
            >
              <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
              {t("markPaid")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApply({ status: TransactionStatus.PLANNED }, "bulkMarkedUnpaid")}
            >
              <Undo className="mr-1.5 h-3.5 w-3.5" />
              {t("markUnpaid")}
            </Button>
          </>
        )}
        <Button type="button" variant="destructive" size="sm" onClick={onDelete}>
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
          {t("deleteSelected")}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bulk-category">{t("formCategory")}</Label>
          <div className="flex gap-2">
            <Select
              id="bulk-category"
              value={categoryId}
              onChange={(e) => setChoice((prev) => ({ ...prev, categoryId: e.target.value }))}
            >
              <option value="">{t("changeCategory")}</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              disabled={!categoryId}
              aria-label={t("applyCategory")}
              onClick={() => {
                onApply({ categoryId }, "bulkRecategorized");
                setChoice((prev) => ({ ...prev, categoryId: "" }));
              }}
            >
              {t("applyChange")}
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bulk-card">{t("formCreditCard")}</Label>
          <div className="flex gap-2">
            <Select
              id="bulk-card"
              value={cardId}
              onChange={(e) => setChoice((prev) => ({ ...prev, cardId: e.target.value }))}
            >
              <option value="">{t("changeCard")}</option>
              <option value="none">{t("noCreditCard")}</option>
              {creditCards?.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.name}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              disabled={!cardId}
              aria-label={t("applyCard")}
              onClick={() => {
                onApply({ creditCardId: cardId === "none" ? "" : cardId }, "bulkMovedToCard");
                setChoice((prev) => ({ ...prev, cardId: "" }));
              }}
            >
              {t("applyChange")}
            </Button>
          </div>
        </div>
      </div>
    </fieldset>
  );
}
