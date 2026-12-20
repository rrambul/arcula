"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { IconReceipt as Receipt } from "@tabler/icons-react";

/**
 * The page with no purchase at all: one explanation and one button, without
 * the views, search and tabs that would only frame nothing.
 */
export function InstallmentFirstRun({ onCreate }: { onCreate: () => void }) {
  const t = useTranslations("installments");
  return (
    <EmptyState
      icon={Receipt}
      title={t("noInstallments")}
      description={t("emptyDescription")}
      tips={[t("emptyTipPlanned"), t("emptyTipPaid")]}
      actionLabel={t("newInstallment")}
      actionVariant="default"
      onAction={onCreate}
    />
  );
}
