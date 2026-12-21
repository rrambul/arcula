"use client";

import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import type { TransactionType } from "@arcula/shared-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { statusesForType } from "../lib/transactions";
import { STATUS_LABEL_KEYS } from "../lib/transaction-form";

/** The statuses the selected type can have: paid for an expense, received for income. */
export function TransactionFormStatusField({
  registration,
  type,
}: {
  /** register("status"), called by the dialog to keep the field order. */
  registration: UseFormRegisterReturn<"status">;
  type: TransactionType;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="space-y-2">
      <Label htmlFor="status">{t("formStatus")}</Label>
      <Select id="status" {...registration}>
        {statusesForType(type).map((status) => (
          <option key={status} value={status}>
            {t(STATUS_LABEL_KEYS[status])}
          </option>
        ))}
      </Select>
    </div>
  );
}
