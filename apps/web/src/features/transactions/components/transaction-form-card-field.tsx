"use client";

import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import type { CreditCard } from "@arcula/shared-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

/**
 * Which credit card a purchase went on, so the card filter and the card's
 * bill include it. Hidden until the user has a card.
 */
export function TransactionFormCardField({
  registration,
  cards,
}: {
  /** register("creditCardId", …), called by the dialog to keep the field order. */
  registration: UseFormRegisterReturn<"creditCardId">;
  cards: CreditCard[] | undefined;
}) {
  const t = useTranslations("transactions");
  if (!cards?.length) return null;

  return (
    <div className="space-y-2">
      <Label htmlFor="creditCardId">{t("formCreditCard")}</Label>
      <Select id="creditCardId" {...registration}>
        <option value="">{t("noCreditCard")}</option>
        {cards.map((card) => (
          <option key={card.id} value={card.id}>
            {card.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
