"use client";

import { useTranslations } from "next-intl";
import { IconPlus as Plus } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

/**
 * The investments page header, the same while loading, empty, failed or
 * listing, so nothing jumps when the data arrives. The add button shares the
 * title's row on phones, and the description hides there, so the first figure
 * is not a screen away. With no positions yet the empty state holds the one
 * "add" button, so this one is hidden but keeps its place.
 */
export function InvestmentListHeader({
  onCreate,
  hideCreate,
}: {
  onCreate: () => void;
  hideCreate: boolean;
}) {
  const t = useTranslations("investments");
  return (
    <PageHeader
      title={t("title")}
      description={t("description")}
      hint={t("pageHint")}
      guide="investments"
      className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2"
      descriptionClassName="hidden sm:block"
    >
      <Button
        onClick={onCreate}
        size="sm"
        className={hideCreate ? "invisible h-9 px-3" : "h-9 px-3"}
        aria-hidden={hideCreate || undefined}
        tabIndex={hideCreate ? -1 : undefined}
      >
        <Plus aria-hidden className="h-4 w-4 sm:mr-2" />
        <span className="sr-only sm:not-sr-only">{t("addInvestment")}</span>
      </Button>
    </PageHeader>
  );
}
