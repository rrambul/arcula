"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { CreditCard } from "@arcula/shared-types";
import { createCreditCardSchema, type CreateCreditCardInput } from "@arcula/shared-validators";
import { useCreateCreditCard, useUpdateCreditCard } from "../api/use-credit-cards";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InfoHint } from "@/components/ui/info-hint";
import { currencySymbol } from "@/lib/money-input";
import { ColorPicker } from "@/components/ui/color-picker";
import { FALLBACK_COLOR } from "../lib/card-color";
import { FieldError } from "@/components/ui/field-error";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card?: CreditCard;
}

export function CreditCardFormDialog({ open, onOpenChange, card }: Props) {
  const t = useTranslations("creditCards");
  const tc = useTranslations("common");
  const isEditing = !!card;
  const createMutation = useCreateCreditCard();
  const updateMutation = useUpdateCreditCard();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateCreditCardInput>({
    resolver: zodResolver(createCreditCardSchema),
    defaultValues: {
      name: "",
      brand: null,
      creditLimit: 0,
      closingDay: 1,
      dueDay: 10,
      color: FALLBACK_COLOR,
      icon: null,
    },
  });

  useEffect(() => {
    if (open) {
      reset(
        card
          ? {
              name: card.name,
              brand: card.brand,
              creditLimit: card.creditLimit,
              closingDay: card.closingDay,
              dueDay: card.dueDay,
              color: card.color,
              icon: card.icon,
            }
          : {
              name: "",
              brand: null,
              creditLimit: 0,
              closingDay: 1,
              dueDay: 10,
              color: FALLBACK_COLOR,
              icon: null,
            },
      );
    }
  }, [open, card, reset]);

  function onSubmit(data: CreateCreditCardInput) {
    if (isEditing) {
      updateMutation.mutate(
        { id: card.id, data },
        {
          onSuccess: () => {
            toast.success(t("creditCardUpdated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          toast.success(t("creditCardCreated"));
          onOpenChange(false);
        },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? t("editCreditCard") : t("newCreditCard")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">{t("formName")}</Label>
              <Input
                id="name"
                placeholder={t("formNamePlaceholder")}
                {...register("name")}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "name-error" : undefined}
              />
              <FieldError id="name-error" error={errors.name} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="brand">{t("formBrand")}</Label>
              <Input id="brand" placeholder={t("formBrandPlaceholder")} {...register("brand")} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="creditLimit">{t("formLimit", { currency: currencySymbol() })}</Label>
              <Input
                id="creditLimit"
                type="number"
                step="0.01"
                min="0"
                {...register("creditLimit", { valueAsNumber: true })}
                aria-invalid={!!errors.creditLimit}
                aria-describedby={errors.creditLimit ? "creditLimit-error" : undefined}
              />
              <FieldError id="creditLimit-error" error={errors.creditLimit} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="closingDay">{t("formClosingDay")}</Label>
                <InfoHint text={t("hintClosingDay")} label={t("formClosingDay")} />
              </div>
              <Input
                id="closingDay"
                type="number"
                min="1"
                max="31"
                {...register("closingDay", { valueAsNumber: true })}
                aria-invalid={!!errors.closingDay}
                aria-describedby={errors.closingDay ? "closingDay-error" : undefined}
              />
              <FieldError id="closingDay-error" error={errors.closingDay} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="dueDay">{t("formDueDay")}</Label>
                <InfoHint text={t("hintDueDay")} label={t("formDueDay")} />
              </div>
              <Input
                id="dueDay"
                type="number"
                min="1"
                max="31"
                {...register("dueDay", { valueAsNumber: true })}
                aria-invalid={!!errors.dueDay}
                aria-describedby={errors.dueDay ? "dueDay-error" : undefined}
              />
              <FieldError id="dueDay-error" error={errors.dueDay} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="color">{t("formColor")}</Label>
            <ColorPicker
              id="color"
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
