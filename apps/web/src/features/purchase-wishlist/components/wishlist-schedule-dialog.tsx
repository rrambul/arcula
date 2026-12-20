"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { TransactionType, CategoryType } from "@arcula/shared-types";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { formatCurrency, toUtcMonth } from "@arcula/shared-utils";
import { useScheduleWishlistItem } from "../api/use-purchase-wishlist";
import { useCategories } from "@/features/categories";
import { useTransactions } from "@/features/transactions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useFormatDay } from "@/lib/use-format-day";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: PurchaseWishlistItem;
}

/**
 * Turns a wishlist item into a planned transaction so it's counted once. Either
 * creates a planned expense (pick a category) or links an existing transaction
 * from the item's planned month.
 */
export function WishlistScheduleDialog({ open, onOpenChange, item }: Props) {
  const t = useTranslations("wishlist");
  const tc = useTranslations("common");
  const schedule = useScheduleWishlistItem();
  const { data: categories } = useCategories();
  const formatDay = useFormatDay();

  const expenseCategories = useMemo(
    () => (categories ?? []).filter((c) => c.type === CategoryType.EXPENSE),
    [categories],
  );

  const plannedMonth = item ? toUtcMonth(item.plannedDate) : "";
  const { data: monthTransactions } = useTransactions({
    month: plannedMonth,
    type: TransactionType.EXPENSE,
  });

  const [mode, setMode] = useState<"create" | "link">("create");
  const [categoryId, setCategoryId] = useState("");
  const [transactionId, setTransactionId] = useState("");

  useEffect(() => {
    if (open) {
      setMode("create");
      setCategoryId(expenseCategories[0]?.id ?? "");
      setTransactionId("");
    }
  }, [open, expenseCategories]);

  if (!item) return null;

  const canSubmit = mode === "create" ? !!categoryId : !!transactionId;

  async function onSubmit() {
    if (!item || !canSubmit) return;
    const data = mode === "create" ? { categoryId } : { transactionId };
    try {
      await schedule.mutateAsync({ id: item.id, data });
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    toast.success(t("scheduled"));
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("scheduleTitle")}</DialogTitle>
          <DialogDescription>
            {t("scheduleDescription", {
              title: item.title,
              amount: formatCurrency(item.price),
              date: formatDay(item.plannedDate),
            })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-4">
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === "create"} onChange={() => setMode("create")} />
              <span className="text-sm">{t("scheduleModeCreate")}</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === "link"} onChange={() => setMode("link")} />
              <span className="text-sm">{t("scheduleModeLink")}</span>
            </label>
          </div>

          {mode === "create" ? (
            <div className="space-y-2">
              <Label htmlFor="schedule-category">{t("formCategory")}</Label>
              <Select
                id="schedule-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {expenseCategories.length === 0 && <option value="">{tc("uncategorized")}</option>}
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="schedule-transaction">{t("scheduleLinkLabel")}</Label>
              <Select
                id="schedule-transaction"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
              >
                <option value="">{t("scheduleLinkPlaceholder")}</option>
                {(monthTransactions ?? []).map((tx) => (
                  <option key={tx.id} value={tx.id}>
                    {tx.title} — {formatCurrency(tx.amount)}
                  </option>
                ))}
              </Select>
              {(monthTransactions ?? []).length === 0 && (
                <p className="text-xs text-muted-foreground">{t("scheduleLinkEmpty")}</p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tc("cancel")}
          </Button>
          <Button onClick={onSubmit} disabled={!canSubmit || schedule.isPending}>
            {schedule.isPending ? tc("saving") : t("scheduleCta")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
