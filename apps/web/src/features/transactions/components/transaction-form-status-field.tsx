"use client";

import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import type { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { STATUS_LABEL_KEYS, formStatusOptions } from "../lib/transaction-form";

/**
 * Planned, or done (paid for an expense, received for income). Overdue is not
 * offered: it follows from the date. A row already overdue still shows it.
 */
export function TransactionFormStatusField({
  registration,
  type,
  savedStatus,
}: {
  /** register("status"), called by the dialog to keep the field order. */
  registration: UseFormRegisterReturn<"status">;
  type: TransactionType;
  /** The edited row's stored status, if any. */
  savedStatus?: TransactionStatus;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="space-y-2">
      <Label htmlFor="status">{t("formStatus")}</Label>
      <Select id="status" {...registration}>
        {formStatusOptions(type, savedStatus).map((status) => (
          <option key={status} value={status}>
            {t(STATUS_LABEL_KEYS[status])}
          </option>
        ))}
      </Select>
    </div>
  );
}
