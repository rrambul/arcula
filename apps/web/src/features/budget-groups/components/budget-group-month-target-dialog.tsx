"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { BudgetGroup } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { setBudgetGroupMonthlyTargetSchema } from "@arcula/shared-validators";
import {
  useSetBudgetGroupMonthlyTarget,
  useResetBudgetGroupMonthlyTarget,
} from "../api/use-budget-groups";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { formatMonthLabel } from "@/lib/month-label";
import { formatMoneyInput, parseMoneyInput } from "@/lib/money-input";
import { useFormatter, useLocale, useTranslations } from "next-intl";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: BudgetGroup;
  month: string; // YYYY-MM
  /** The current override amount for this month, if one exists. */
  override?: number;
  /**
   * What the month's target is without an override: for a share-of-income
   * budget, its share of the month's income (as the card shows it), else the
   * standing amount. The field starts from the target the card shows, so
   * saving it unchanged changes nothing.
   */
  defaultTarget: number;
}

export function BudgetGroupMonthTargetDialog({
  open,
  onOpenChange,
  group,
  month,
  override,
  defaultTarget,
}: Props) {
  const t = useTranslations("budgetGroups");
  const tc = useTranslations("common");
  const locale = useLocale();
  const format = useFormatter();
  const setTarget = useSetBudgetGroupMonthlyTarget();
  const resetTarget = useResetBudgetGroupMonthlyTarget();
  const isPending = setTarget.isPending || resetTarget.isPending;

  const seed = override ?? defaultTarget;
  const [amount, setAmount] = useState<string>(formatMoneyInput(seed, locale));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAmount(formatMoneyInput(seed, locale));
      setError(null);
    }
  }, [open, seed, locale]);

  function handleSave() {
    const parsed = setBudgetGroupMonthlyTargetSchema.safeParse({
      month,
      amount: parseMoneyInput(amount, locale),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "amountPositive");
      return;
    }
    setTarget.mutate(
      { id: group.id, data: parsed.data },
      {
        onSuccess: () => {
          toast.success(t("monthTargetUpdated"));
          onOpenChange(false);
        },
      },
    );
  }

  function handleReset() {
    resetTarget.mutate(
      { id: group.id, month },
      {
        onSuccess: () => {
          toast.success(t("monthTargetReset"));
          onOpenChange(false);
        },
      },
    );
  }

  const defaultLine =
    group.incomePct != null
      ? t("monthTargetDefaultIncome", {
          pct: format.number(group.incomePct / 100, {
            style: "percent",
            maximumFractionDigits: 1,
          }),
          amount: formatCurrency(defaultTarget),
        })
      : t("defaultAmount", { amount: formatCurrency(defaultTarget) });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("monthTargetTitle", { month: formatMonthLabel(month, locale) })}
          </DialogTitle>
          <DialogDescription>{t("monthTargetDescription", { name: group.name })}</DialogDescription>
        </DialogHeader>

        <form
          id="bg-month-target-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          className="space-y-2"
        >
          <Label htmlFor="bg-month-target">{t("thisMonthTarget")}</Label>
          <MoneyInput
            id="bg-month-target"
            placeholder={formatMoneyInput(0, locale)}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError(null);
            }}
            aria-invalid={!!error}
            aria-describedby={error ? "bg-month-target-error" : "bg-month-target-default"}
          />
          {error ? (
            <FieldError id="bg-month-target-error" error={{ message: error }} />
          ) : (
            <p id="bg-month-target-default" className="text-xs text-muted-foreground">
              {defaultLine}
            </p>
          )}
        </form>

        <DialogFooter>
          {override !== undefined && (
            <Button type="button" variant="ghost" onClick={handleReset} disabled={isPending}>
              {t("resetToDefault")}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {tc("cancel")}
          </Button>
          <Button type="submit" form="bg-month-target-form" disabled={isPending}>
            {isPending ? tc("saving") : tc("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
