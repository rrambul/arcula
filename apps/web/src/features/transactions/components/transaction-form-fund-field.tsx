"use client";

import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import type { Fund } from "@arcula/shared-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

/** The goal (cofrinho) an expense was paid from, if any. */
export function TransactionFormFundField({
  registration,
  funds,
}: {
  /** register("fundId", …), called by the dialog to keep the field order. */
  registration: UseFormRegisterReturn<"fundId">;
  funds: Fund[] | undefined;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="space-y-2">
      <Label htmlFor="fundId">{t("fundOptional")}</Label>
      <Select id="fundId" aria-describedby="fundId-hint" {...registration}>
        <option value="">{t("noFund")}</option>
        {funds
          ?.filter((f) => !f.parentId)
          .map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
      </Select>
      <p id="fundId-hint" className="text-xs text-muted-foreground">
        {t("fundLinkHint")}
      </p>
    </div>
  );
}
