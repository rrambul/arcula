"use client";

import { useTranslations } from "next-intl";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { CreateInstallmentPurchaseInput } from "@arcula/shared-validators";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { currencySymbol } from "@/lib/money-input";

interface Props {
  register: UseFormRegister<CreateInstallmentPurchaseInput>;
  errors: FieldErrors<CreateInstallmentPurchaseInput>;
  isEditing: boolean;
}

/** The installment form's plan fields: title, total, number of installments and first date. */
export function InstallmentPlanFields({ register, errors, isEditing }: Props) {
  const t = useTranslations("installments");
  return (
    <>
      {/* Title + Total Amount */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">{t("formTitle")}</Label>
          <Input
            id="title"
            placeholder={t("formTitlePlaceholder")}
            {...register("title")}
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? "title-error" : undefined}
          />
          <FieldError id="title-error" error={errors.title} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="totalAmount">
            {t("formTotalAmount", { currency: currencySymbol() })}
          </Label>
          <Input
            id="totalAmount"
            type="number"
            step="0.01"
            min="0"
            placeholder={t("formAmountPlaceholder")}
            {...register("totalAmount", { valueAsNumber: true })}
            aria-invalid={!!errors.totalAmount}
            aria-describedby={errors.totalAmount ? "totalAmount-error" : undefined}
          />
          <FieldError id="totalAmount-error" error={errors.totalAmount} />
          {isEditing && <p className="text-xs text-muted-foreground">{t("editTotalHint")}</p>}
        </div>
      </div>

      {/* Number of installments + First date */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="numInstallments">{t("formNumInstallments")}</Label>
          <Input
            id="numInstallments"
            type="number"
            min="1"
            max="48"
            {...register("numInstallments", { valueAsNumber: true })}
            aria-invalid={!!errors.numInstallments}
            aria-describedby={errors.numInstallments ? "numInstallments-error" : undefined}
          />
          <FieldError id="numInstallments-error" error={errors.numInstallments} />
          {isEditing && <p className="text-xs text-muted-foreground">{t("reshapeHint")}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="firstInstallmentDate">{t("formFirstDate")}</Label>
          <Input
            id="firstInstallmentDate"
            type="date"
            {...register("firstInstallmentDate", { valueAsDate: true })}
            aria-invalid={!!errors.firstInstallmentDate}
            aria-describedby={
              errors.firstInstallmentDate ? "firstInstallmentDate-error" : undefined
            }
          />
          <FieldError id="firstInstallmentDate-error" error={errors.firstInstallmentDate} />
        </div>
      </div>
    </>
  );
}
