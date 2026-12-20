"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { z } from "zod";
import { useTranslations } from "next-intl";
import { WISHLIST_PAYMENT_METHODS } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { MAX_INSTALLMENTS, type createPurchaseWishlistItemSchema } from "@arcula/shared-validators";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { FieldError } from "@/components/ui/field-error";
import { PAYMENT_METHOD_LABEL_KEY } from "../lib/payment";

/** What the wishlist form holds before validation (the schema's input side). */
export type WishlistFormValues = z.input<typeof createPurchaseWishlistItemSchema>;

interface Props {
  register: UseFormRegister<WishlistFormValues>;
  errors: FieldErrors<WishlistFormValues>;
  /** What each installment costs with the values typed so far; null when the price is not split. */
  installmentAmount: number | null;
  /** The installments count typed so far, for the hint next to `installmentAmount`. */
  installments: number;
}

/** The wishlist form's payment row: how the item will be paid and in how many installments. */
export function WishlistPaymentFields({
  register,
  errors,
  installmentAmount,
  installments,
}: Props) {
  const t = useTranslations("wishlist");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="paymentMethod">{t("formPaymentMethod")}</Label>
        <Select id="paymentMethod" {...register("paymentMethod")}>
          <option value="">{t("paymentNotDecided")}</option>
          {WISHLIST_PAYMENT_METHODS.map((method) => (
            <option key={method} value={method}>
              {t(PAYMENT_METHOD_LABEL_KEY[method])}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="installments">{t("formInstallments")}</Label>
        <Input
          id="installments"
          type="number"
          step="1"
          min="1"
          max={MAX_INSTALLMENTS}
          // A cleared field is left out (the API stores 1) instead of failing as NaN.
          {...register("installments", {
            setValueAs: (value: unknown) =>
              value === "" || value == null ? undefined : Number(value),
          })}
          aria-invalid={!!errors.installments}
          aria-describedby={
            errors.installments
              ? "installments-error"
              : installmentAmount !== null
                ? "installments-hint"
                : undefined
          }
        />
        <FieldError id="installments-error" error={errors.installments} />
        {installmentAmount !== null && (
          <p id="installments-hint" className="text-xs text-muted-foreground">
            {t("installmentsBadge", {
              count: installments,
              amount: formatCurrency(installmentAmount),
            })}
          </p>
        )}
      </div>
    </div>
  );
}
