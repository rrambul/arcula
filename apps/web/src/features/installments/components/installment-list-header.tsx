"use client";

import { useTranslations } from "next-intl";
import { IconPlus as Plus } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { MonthSelector } from "@/components/ui/month-selector";
import { PageHeader } from "@/components/ui/page-header";
import { StickyPageBar } from "@/components/ui/sticky-page-bar";

/**
 * The installments page header, the same while loading, empty, failed or
 * listing. The add button shares the title's row on phones and the description
 * hides there, so the first purchase is not a screen away. In the month view
 * it becomes the sticky month bar, as on the dashboard. With no purchase yet
 * the empty state holds the one "add" button, so this one is hidden but keeps
 * its place.
 */
export function InstallmentListHeader({
  onCreate,
  hideCreate,
  withMonth,
}: {
  onCreate: () => void;
  hideCreate: boolean;
  /** Shows the month selector and sticks the bar to the top (month view). */
  withMonth: boolean;
}) {
  const t = useTranslations("installments");
  const header = (
    <PageHeader
      title={t("title")}
      description={t("description")}
      hint={t("pageHint")}
      guide="installments"
      className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2"
      descriptionClassName="hidden sm:block"
    >
      {withMonth && <MonthSelector />}
      <Button
        onClick={onCreate}
        size="sm"
        // Hidden, it is no anchor: the tour's step then centres instead of
        // pointing at an empty spot.
        data-tour={hideCreate ? undefined : "installments-new"}
        className={hideCreate ? "invisible h-9 px-3" : "h-9 px-3"}
        aria-hidden={hideCreate || undefined}
        tabIndex={hideCreate ? -1 : undefined}
      >
        <Plus aria-hidden className="h-4 w-4 sm:mr-1.5" />
        <span className="hidden sm:inline">{t("newInstallment")}</span>
        {/* Beside the month selector a phone has room for the icon only. */}
        <span className={withMonth ? "sr-only" : "ml-1.5 sm:hidden"}>{t("newShort")}</span>
      </Button>
    </PageHeader>
  );
  return <StickyPageBar stuck={withMonth}>{header}</StickyPageBar>;
}
