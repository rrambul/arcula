"use client";

import { useTranslations } from "next-intl";
import type { Control, UseFormRegister } from "react-hook-form";
import type { CreditCard, Fund, TransactionStatus, TransactionType } from "@arcula/shared-types";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TransactionFormStatusField } from "./transaction-form-status-field";
import { TransactionFormCardField } from "./transaction-form-card-field";
import { TransactionFormTagsField } from "./transaction-form-tags-field";
import { TransactionFormFundField } from "./transaction-form-fund-field";
import { TransactionFormRecurrence } from "./transaction-form-recurrence";

/** The fields under "More details": status, card, description, tags, goal and repeat. */
export function TransactionFormDetails({
  id,
  register,
  control,
  onStatusPicked,
  type,
  savedStatus,
  cards,
  funds,
  tagsInput,
  onTagsChange,
  isRecurring,
  onRecurringChange,
}: {
  /** The region's id, named by the toggle's aria-controls. */
  id: string;
  register: UseFormRegister<CreateTransactionInput>;
  control: Control<CreateTransactionInput>;
  /** Called when the user picks a status, so it stops following the date. */
  onStatusPicked: () => void;
  type: TransactionType;
  savedStatus?: TransactionStatus;
  cards: CreditCard[] | undefined;
  funds: Fund[] | undefined;
  tagsInput: string;
  onTagsChange: (value: string) => void;
  isRecurring: boolean;
  onRecurringChange: (isRecurring: boolean) => void;
}) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");

  return (
    <div id={id} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TransactionFormStatusField
          registration={register("status", { onChange: onStatusPicked })}
          type={type}
          savedStatus={savedStatus}
        />

        <TransactionFormCardField
          registration={register("creditCardId", {
            setValueAs: (value: string | null) => (value ? value : null),
          })}
          cards={cards}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">{t("formDescription")}</Label>
        <Input id="description" placeholder={tc("additionalNotes")} {...register("description")} />
      </div>

      <TransactionFormTagsField value={tagsInput} onChange={onTagsChange} />

      <TransactionFormFundField
        registration={register("fundId", {
          setValueAs: (value: string | null) => (value ? value : null),
        })}
        funds={funds}
      />

      <TransactionFormRecurrence
        isRecurring={isRecurring}
        onRecurringChange={onRecurringChange}
        register={register}
        control={control}
      />
    </div>
  );
}
