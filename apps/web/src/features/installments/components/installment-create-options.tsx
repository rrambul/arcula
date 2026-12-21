"use client";

import { useTranslations } from "next-intl";
import type { UseFormRegister } from "react-hook-form";
import type { CreateInstallmentPurchaseInput } from "@arcula/shared-validators";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

interface Props {
  register: UseFormRegister<CreateInstallmentPurchaseInput>;
  isPlanned: boolean | undefined;
  elapsedCount: number;
}

/** The two checkboxes only a new purchase shows: "not bought yet" and "mark elapsed as paid". */
export function InstallmentCreateOptions({ register, isPlanned, elapsedCount }: Props) {
  const t = useTranslations("installments");
  return (
    <>
      {/* A purchase the user is only weighing up. The parcelas are still
          generated, so the month view and the allowance answer "what happens
          if I buy this" — confirming it later just drops the flag. */}
      <div className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/30 p-3">
        <Checkbox id="isPlanned" className="mt-0.5" {...register("isPlanned")} />
        <div className="space-y-0.5">
          <Label htmlFor="isPlanned" className="text-sm font-normal leading-relaxed">
            {t("notBoughtYet")}
          </Label>
          <p className="text-xs text-muted-foreground">{t("notBoughtYetHint")}</p>
        </div>
      </div>

      {/* Offer to mark already-elapsed installments as paid (backdated purchases) */}
      {!isPlanned && elapsedCount > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/30 p-3">
          <Checkbox id="markElapsedAsPaid" className="mt-0.5" {...register("markElapsedAsPaid")} />
          <Label htmlFor="markElapsedAsPaid" className="text-sm font-normal leading-relaxed">
            {t("markElapsedPaid", { count: elapsedCount })}
          </Label>
        </div>
      )}
    </>
  );
}
