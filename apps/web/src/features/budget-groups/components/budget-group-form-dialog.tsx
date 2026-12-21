"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { BudgetGroup } from "@arcula/shared-types";
import { BudgetGroupSource } from "@arcula/shared-types";
import { createBudgetGroupSchema, type CreateBudgetGroupInput } from "@arcula/shared-validators";
import { useCreateBudgetGroup, useUpdateBudgetGroup } from "../api/use-budget-groups";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ColorPicker } from "@/components/ui/color-picker";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { FieldError } from "@/components/ui/field-error";
import { formatMoneyInput, parseMoneyInput } from "@/lib/money-input";
import { useLocale, useTranslations } from "next-intl";
import {
  EMPTY_BUDGET_GROUP_FORM,
  budgetGroupFormValues,
  budgetGroupSubmitData,
  emptyAsNull,
  initialTargetMode,
  optionalMoney,
  type BudgetGroupFormInput,
  type TargetMode,
} from "../lib/budget-group-form";
import { BudgetGroupTargetModeField } from "./budget-group-target-mode-field";
import { BudgetGroupIncomePctField } from "./budget-group-income-pct-field";
import { BudgetGroupStretchField } from "./budget-group-stretch-field";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budgetGroup?: BudgetGroup;
}

export function BudgetGroupFormDialog({ open, onOpenChange, budgetGroup }: Props) {
  const t = useTranslations("budgetGroups");
  const tc = useTranslations("common");
  const locale = useLocale();
  const isEditing = !!budgetGroup;
  const createMutation = useCreateBudgetGroup();
  const updateMutation = useUpdateBudgetGroup();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const [targetMode, setTargetMode] = useState<TargetMode>("fixed");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<BudgetGroupFormInput, unknown, CreateBudgetGroupInput>({
    resolver: zodResolver(createBudgetGroupSchema),
    defaultValues: EMPTY_BUDGET_GROUP_FORM,
  });

  useEffect(() => {
    if (open) {
      reset(budgetGroupFormValues(budgetGroup));
      setTargetMode(initialTargetMode(budgetGroup));
    }
  }, [open, budgetGroup, reset]);

  const sourceType = watch("sourceType");
  const isInvestments = sourceType === BudgetGroupSource.INVESTMENTS;
  const shareOfIncome = isInvestments && targetMode === "income";

  function switchMode(mode: TargetMode) {
    setTargetMode(mode);
    if (mode === "fixed") setValue("incomePct", null, { shouldDirty: true });
  }

  function onSubmit(raw: CreateBudgetGroupInput) {
    const data = budgetGroupSubmitData(raw, { shareOfIncome, isInvestments });
    if (shareOfIncome && data.incomePct == null) {
      setError("incomePct", { type: "required", message: t("formIncomePctRequired") });
      return;
    }
    if (isEditing) {
      updateMutation.mutate(
        { id: budgetGroup.id, data },
        {
          onSuccess: () => {
            toast.success(t("updated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          toast.success(t("created"));
          onOpenChange(false);
        },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? t("editBudgetGroup") : t("newBudgetGroup")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bg-name">{t("formName")}</Label>
            <Input
              id="bg-name"
              placeholder={t("formNamePlaceholder")}
              {...register("name")}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "bg-name-error" : undefined}
            />
            <FieldError id="bg-name-error" error={errors.name} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bg-source">{t("formSourceType")}</Label>
            <Select id="bg-source" {...register("sourceType")}>
              <option value={BudgetGroupSource.CATEGORIES}>{t("sourceCategories")}</option>
              <option value={BudgetGroupSource.INVESTMENTS}>{t("sourceInvestments")}</option>
              <option value={BudgetGroupSource.FUND_DEPOSITS}>{t("sourceFundDeposits")}</option>
            </Select>
          </div>

          {isInvestments && <BudgetGroupTargetModeField value={targetMode} onChange={switchMode} />}

          {shareOfIncome && (
            <BudgetGroupIncomePctField
              registration={register("incomePct", { setValueAs: emptyAsNull })}
              error={errors.incomePct}
            />
          )}

          <div className="space-y-2">
            <Label htmlFor="bg-target">{t("formDefaultMonthlyTarget")}</Label>
            <MoneyInput
              id="bg-target"
              placeholder={formatMoneyInput(0, locale)}
              {...register("monthlyTarget", {
                setValueAs: (v: unknown) => parseMoneyInput(v, locale),
              })}
              aria-invalid={!!errors.monthlyTarget}
              aria-describedby={
                errors.monthlyTarget
                  ? "bg-target-error"
                  : shareOfIncome
                    ? "bg-target-hint"
                    : undefined
              }
            />
            {errors.monthlyTarget ? (
              <FieldError id="bg-target-error" error={errors.monthlyTarget} />
            ) : shareOfIncome ? (
              <p id="bg-target-hint" className="text-xs text-muted-foreground">
                {t("formFallbackTargetHint")}
              </p>
            ) : null}
          </div>

          {isInvestments && (
            <BudgetGroupStretchField
              registration={register("stretchTarget", {
                setValueAs: (v: unknown) => optionalMoney(v, locale),
              })}
              error={errors.stretchTarget}
            />
          )}

          <div className="space-y-2">
            <Label htmlFor="bg-icon">{t("formIcon")}</Label>
            <EmojiPicker
              id="bg-icon"
              value={watch("icon")}
              onChange={(v) => setValue("icon", v, { shouldDirty: true })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bg-color">{t("formColor")}</Label>
            <ColorPicker
              id="bg-color"
              ariaLabel={t("formColor")}
              value={watch("color")}
              onChange={(v) => setValue("color", v, { shouldDirty: true, shouldValidate: true })}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tc("saving") : isEditing ? tc("update") : tc("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
