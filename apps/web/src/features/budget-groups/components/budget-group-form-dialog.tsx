"use client";

import { useEffect, useState } from "react";
import { useForm, type DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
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
import { cn } from "@/lib/utils";
import { formatMoneyInput, parseMoneyInput } from "@/lib/money-input";
import { useLocale, useTranslations } from "next-intl";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budgetGroup?: BudgetGroup;
}

/** What the fields hold: `sourceType` may be unset — the schema defaults it on submit. */
type BudgetGroupFormInput = z.input<typeof createBudgetGroupSchema>;

/** How an INVESTMENTS budget resolves its monthly target. */
type TargetMode = "fixed" | "income";

/** An empty number field submits as null, not NaN — the schema treats null as "unset". */
const emptyAsNull = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));

/** An optional money field: empty is null ("unset"); anything else reads as typed money. */
const optionalMoney = (v: unknown, locale: string) =>
  v === "" || v === null || v === undefined ? null : parseMoneyInput(v, locale);

/** No monthly target: the field starts empty, showing its placeholder, not a "0". */
const EMPTY: DefaultValues<BudgetGroupFormInput> = {
  name: "",
  icon: null,
  color: "#6366f1",
  sourceType: BudgetGroupSource.CATEGORIES,
  incomePct: null,
  stretchTarget: null,
};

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
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (open) {
      reset(
        budgetGroup
          ? {
              name: budgetGroup.name,
              icon: budgetGroup.icon,
              color: budgetGroup.color,
              monthlyTarget: budgetGroup.monthlyTarget,
              sourceType: budgetGroup.sourceType,
              incomePct: budgetGroup.incomePct ?? null,
              stretchTarget: budgetGroup.stretchTarget ?? null,
            }
          : EMPTY,
      );
      setTargetMode(budgetGroup?.incomePct != null ? "income" : "fixed");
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
    // The share and the stretch only mean something on an INVESTMENTS budget, and
    // the share only in "share of income" mode — everything else goes out as null.
    const data: CreateBudgetGroupInput = {
      ...raw,
      incomePct: shareOfIncome ? (raw.incomePct ?? null) : null,
      stretchTarget: isInvestments ? (raw.stretchTarget ?? null) : null,
    };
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

          {isInvestments && (
            <div className="space-y-2">
              <span className="text-sm font-medium leading-none">{t("formTargetMode")}</span>
              <div
                role="radiogroup"
                aria-label={t("formTargetMode")}
                className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1"
              >
                {(["fixed", "income"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={targetMode === mode}
                    onClick={() => switchMode(mode)}
                    className={cn(
                      "rounded-sm px-3 py-1.5 text-sm font-medium transition-colors",
                      targetMode === mode
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {mode === "fixed" ? t("targetModeFixed") : t("targetModeIncome")}
                  </button>
                ))}
              </div>
            </div>
          )}

          {shareOfIncome && (
            <div className="space-y-2">
              <Label htmlFor="bg-income-pct">{t("formIncomePct")}</Label>
              <Input
                id="bg-income-pct"
                type="number"
                step="0.5"
                min="0"
                max="100"
                placeholder="20"
                {...register("incomePct", { setValueAs: emptyAsNull })}
                aria-invalid={!!errors.incomePct}
                aria-describedby={errors.incomePct ? "bg-income-pct-error" : "bg-income-pct-hint"}
              />
              {errors.incomePct ? (
                <FieldError id="bg-income-pct-error" error={errors.incomePct} />
              ) : (
                <p id="bg-income-pct-hint" className="text-xs text-muted-foreground">
                  {t("formIncomePctHint")}
                </p>
              )}
            </div>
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
            <div className="space-y-2">
              <Label htmlFor="bg-stretch">{t("formStretchTarget")}</Label>
              <MoneyInput
                id="bg-stretch"
                placeholder={formatMoneyInput(0, locale)}
                {...register("stretchTarget", {
                  setValueAs: (v: unknown) => optionalMoney(v, locale),
                })}
                aria-invalid={!!errors.stretchTarget}
                aria-describedby={errors.stretchTarget ? "bg-stretch-error" : "bg-stretch-hint"}
              />
              {errors.stretchTarget ? (
                <FieldError id="bg-stretch-error" error={errors.stretchTarget} />
              ) : (
                <p id="bg-stretch-hint" className="text-xs text-muted-foreground">
                  {t("formStretchTargetHint")}
                </p>
              )}
            </div>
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
