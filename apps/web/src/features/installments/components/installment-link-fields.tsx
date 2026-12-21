"use client";

import { useTranslations } from "next-intl";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { CreateInstallmentPurchaseInput } from "@arcula/shared-validators";
import type { Category, CreditCard, Fund } from "@arcula/shared-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { FieldError } from "@/components/ui/field-error";

interface Props {
  register: UseFormRegister<CreateInstallmentPurchaseInput>;
  errors: FieldErrors<CreateInstallmentPurchaseInput>;
  isEditing: boolean;
  expenseCategories: Category[];
  funds: Fund[] | undefined;
  creditCards: CreditCard[] | undefined;
}

/** The installment form's selects: category (new purchases only), goal and credit card. */
export function InstallmentLinkFields({
  register,
  errors,
  isEditing,
  expenseCategories,
  funds,
  creditCards,
}: Props) {
  const t = useTranslations("installments");
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {!isEditing && (
          <div className="space-y-2">
            <Label htmlFor="categoryId">{t("formCategory")}</Label>
            <Select
              id="categoryId"
              {...register("categoryId")}
              aria-invalid={!!errors.categoryId}
              aria-describedby={errors.categoryId ? "categoryId-error" : undefined}
            >
              <option value="">{t("selectCategory")}</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <FieldError id="categoryId-error" error={errors.categoryId} />
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="fundId">{t("formFund")}</Label>
          <Select
            id="fundId"
            {...register("fundId", {
              setValueAs: (value: string) => (value === "" ? null : value),
            })}
          >
            <option value="">{t("noFund")}</option>
            {funds?.map((fund) => (
              <option key={fund.id} value={fund.id}>
                {fund.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="creditCardId">{t("formCreditCard")}</Label>
        <Select
          id="creditCardId"
          {...register("creditCardId", {
            setValueAs: (value: string) => (value === "" ? null : value),
          })}
        >
          <option value="">{t("noCreditCard")}</option>
          {creditCards?.map((card) => (
            <option key={card.id} value={card.id}>
              {card.name}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}
