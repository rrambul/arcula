"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { PurchaseList } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { IconCalendarPlus as CalendarPlus } from "@tabler/icons-react";
import { usePlanPurchaseList, usePurchaseLists } from "../api/use-purchase-lists";
import { plannableLists } from "../lib/lists";
import {
  planFormValues,
  planListFormSchema,
  toPlanRequest,
  type PlanListFormOutput,
  type PlanListFormValues,
} from "../lib/purchase-list-form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { FieldError } from "@/components/ui/field-error";
import { TIER_LABEL_KEY, TIER_ORDER } from "@/lib/wishlist-tiers";
import { formatMonthLabel } from "@/lib/month-label";

/** What the dialog opens on: a fixed list (from the list itself), a prefilled month, or neither. */
export interface PlanListTarget {
  list?: PurchaseList;
  month?: string;
}

/**
 * Plans a purchase list into a month: one wishlist entry for its total. Opened
 * from a list it plans that list; opened from the wishlist it lets the user
 * pick one of the lists not yet planned.
 */
export function PlanPurchaseListDialog({
  target,
  onClose,
}: {
  target: PlanListTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations("purchaseLists");
  const tw = useTranslations("wishlist");
  const tc = useTranslations("common");
  const locale = useLocale();
  const planMutation = usePlanPurchaseList();
  const { data: lists } = usePurchaseLists();
  const choices = useMemo(() => plannableLists(lists), [lists]);
  const fixedList = target?.list;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PlanListFormValues, unknown, PlanListFormOutput>({
    resolver: zodResolver(planListFormSchema),
    defaultValues: planFormValues({}),
  });

  useEffect(() => {
    if (target) reset(planFormValues({ listId: target.list?.id, month: target.month }));
  }, [target, reset]);

  async function onSubmit(values: PlanListFormOutput) {
    try {
      await planMutation.mutateAsync(toPlanRequest(values));
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    toast.success(t("planned", { month: formatMonthLabel(values.month, locale, "short") }));
    onClose();
  }

  const nothingToPick = !fixedList && choices.length === 0;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5" />
            {t("planTitle")}
          </DialogTitle>
          <DialogDescription>{t("planDescription")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {fixedList ? (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
              <span className="truncate font-medium">{fixedList.name}</span>
              <span className="shrink-0 font-semibold tabular-nums text-foreground">
                {formatCurrency(fixedList.total)}
              </span>
            </div>
          ) : nothingToPick ? (
            <div className="space-y-2 rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
              <p>{t("planNoLists")}</p>
              <Link
                href="/purchase-lists"
                onClick={onClose}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("planCreateList")}
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="plan-list">{t("planList")}</Label>
              <Select
                id="plan-list"
                {...register("listId")}
                aria-invalid={!!errors.listId}
                aria-describedby={errors.listId ? "plan-list-error" : undefined}
              >
                <option value="">{t("planListPlaceholder")}</option>
                {choices.map((list) => (
                  <option key={list.id} value={list.id}>
                    {t("planListOption", { name: list.name, total: formatCurrency(list.total) })}
                  </option>
                ))}
              </Select>
              <FieldError
                id="plan-list-error"
                error={errors.listId && { message: t("listRequired") }}
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="plan-month">{t("planMonth")}</Label>
              <Input
                id="plan-month"
                type="month"
                {...register("month")}
                aria-invalid={!!errors.month}
                aria-describedby={errors.month ? "plan-month-error" : undefined}
              />
              <FieldError
                id="plan-month-error"
                error={errors.month && { message: t("monthRequired") }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="plan-tier">{tw("formCategory")}</Label>
              <Select id="plan-tier" {...register("tier")}>
                {TIER_ORDER.map((tier) => (
                  <option key={tier} value={tier}>
                    {tw(TIER_LABEL_KEY[tier])}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium leading-none">{tw("formTerm")}</legend>
            <div className="flex gap-4 pt-1">
              <label className="flex items-center gap-2">
                <input type="radio" value="SHORT_TERM" {...register("category")} />
                <span className="text-sm">{tw("shortTerm")}</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" value="LONG_TERM" {...register("category")} />
                <span className="text-sm">{tw("longTerm")}</span>
              </label>
            </div>
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={planMutation.isPending || nothingToPick}>
              {planMutation.isPending ? tc("saving") : t("planSubmit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
