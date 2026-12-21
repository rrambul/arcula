"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { MovementType } from "@arcula/shared-types";
import type { InvestmentMovement } from "@arcula/shared-types";
import { createMovementSchema, type CreateMovementInput } from "@arcula/shared-validators";
import { useTranslations } from "next-intl";
import { useAddMovement, useUpdateMovement } from "../api/use-investments";
import { movementPreviewTotal } from "../lib/investments";
import {
  IconPlus as Plus,
  IconTrendingDown as TrendingDown,
  IconCoins as Coins,
} from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  emptyMovementForm,
  movementFormValues,
  type MovementFormInput,
} from "../lib/movement-form";
import { MovementPreviewCard } from "./movement-preview-card";
import { MovementAmountDateFields } from "./movement-amount-date-fields";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  investmentId: string;
  investmentName: string;
  /** What the position is worth now (`marketValue`): the base of the preview and the resgate warning. */
  currentTotal: number;
  /** The total is a value the user marked, which a movement does not change. */
  valueMarked?: boolean;
  movement?: InvestmentMovement;
}

type MovementFormValues = CreateMovementInput;

export function MovementFormDialog({
  open,
  onOpenChange,
  investmentId,
  investmentName,
  currentTotal,
  valueMarked = false,
  movement,
}: Props) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const addMutation = useAddMovement();
  const updateMutation = useUpdateMovement();
  const isEditing = !!movement;

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<MovementFormInput, unknown, MovementFormValues>({
    resolver: zodResolver(createMovementSchema),
    defaultValues: emptyMovementForm(),
  });

  const watchAmount = useWatch({ control, name: "amount" });
  const watchType = useWatch({ control, name: "type" });
  const watchPlanned = useWatch({ control, name: "isPlanned" });
  const isWithdrawal = watchType === MovementType.RESGATE;
  const isProvento = watchType === MovementType.PROVENTO;

  useEffect(() => {
    if (open) {
      reset(movementFormValues(movement));
    }
  }, [open, reset, movement]);

  function onSubmit(data: MovementFormValues) {
    if (isEditing) {
      updateMutation.mutate(
        { investmentId, movementId: movement.id, data },
        {
          onSuccess: () => {
            toast.success(t("movementUpdated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      addMutation.mutate(
        { investmentId, data },
        {
          onSuccess: () => {
            toast.success(t("movementAdded"));
            onOpenChange(false);
          },
        },
      );
    }
  }

  const isPending = isEditing ? updateMutation.isPending : addMutation.isPending;
  const newTotal = movementPreviewTotal(currentTotal, watchType, watchAmount || 0);
  const resgateExceeds = isWithdrawal && (watchAmount || 0) > currentTotal;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isWithdrawal ? (
              <TrendingDown className="h-5 w-5" />
            ) : isProvento ? (
              <Coins className="h-5 w-5" />
            ) : (
              <Plus className="h-5 w-5" />
            )}
            {isEditing ? t("editMovement") : t("addMovement")}
          </DialogTitle>
          <DialogDescription>{investmentName}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="mov-type">{t("movementType")}</Label>
            <Select id="mov-type" {...register("type")}>
              <option value={MovementType.APORTE}>{t("movementAporte")}</option>
              <option value={MovementType.RESGATE}>{t("movementResgate")}</option>
              <option value={MovementType.PROVENTO}>{t("movementProvento")}</option>
            </Select>
          </div>

          <MovementPreviewCard
            currentTotal={currentTotal}
            newTotal={newTotal}
            amount={watchAmount}
            isEditing={isEditing}
            isPlanned={watchPlanned}
            isWithdrawal={isWithdrawal}
            isProvento={isProvento}
          />
          {valueMarked && !isEditing && !isProvento && (
            <p className="text-xs text-muted-foreground">{t("movementValueNote")}</p>
          )}

          <MovementAmountDateFields
            control={control}
            errors={errors}
            resgateExceeds={resgateExceeds}
          />

          <div className="flex items-center gap-2">
            <Checkbox id="mov-isPlanned" {...register("isPlanned")} />
            <Label htmlFor="mov-isPlanned" className="font-normal">
              {t("formMovementIsPlanned")}
            </Label>
          </div>

          {!isEditing && !isProvento && (
            <div className="flex items-start gap-2">
              <Checkbox
                id="mov-recordTransaction"
                className="mt-0.5"
                aria-describedby="mov-recordTransaction-hint"
                {...register("recordTransaction")}
              />
              <div className="space-y-0.5">
                <Label htmlFor="mov-recordTransaction" className="font-normal">
                  {t("formRecordTransaction")}
                </Label>
                <p id="mov-recordTransaction-hint" className="text-xs text-muted-foreground">
                  {t(
                    isWithdrawal ? "formRecordTransactionHintResgate" : "formRecordTransactionHint",
                  )}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="mov-notes">{t("formNotes")}</Label>
            <Textarea
              id="mov-notes"
              placeholder={t("formNotesPlaceholder")}
              {...register("notes")}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tc("saving") : isEditing ? tc("save") : tc("add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
