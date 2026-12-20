"use client";

import { Fragment } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { IconCircleCheckFilled } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatMonthInline } from "@/lib/month-label";
import { useSetMonth } from "@/lib/stores/month-store";
import type { ImportResult } from "../lib/import-wizard";

/**
 * The wizard's last screen: what was imported, and where to see it. Transactions
 * opens on the selected month, so each link selects an imported month first: a
 * November statement imported in December lands on November.
 */
export function ImportDone({
  result,
  onImportAnother,
}: {
  result: ImportResult;
  onImportAnother: () => void;
}) {
  const t = useTranslations("import");
  const locale = useLocale();
  const setMonth = useSetMonth();
  const latest = result.months.at(-1);
  const others = result.months.slice(0, -1).reverse();

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} guide="import" />
      <Card>
        <CardContent className="animate-fade-up flex flex-col items-center gap-4 py-12 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-primary/10">
            <IconCircleCheckFilled aria-hidden className="h-8 w-8 text-primary" />
          </span>
          <div role="status">
            <h2 className="font-display text-xl font-semibold">{t("successTitle")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("successBody", {
                transactions: result.transactions,
                installments: result.installments,
              })}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild>
              <Link href="/transactions" onClick={() => latest && setMonth(latest)}>
                {latest
                  ? t("goToMonth", { month: formatMonthInline(latest, locale) })
                  : t("goToTransactions")}
              </Link>
            </Button>
            <Button variant="outline" onClick={onImportAnother}>
              {t("importAnother")}
            </Button>
          </div>
          {others.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {t("alsoImportedIn")}{" "}
              {others.map((month, index) => (
                <Fragment key={month}>
                  {index > 0 && ", "}
                  <Link
                    href="/transactions"
                    onClick={() => setMonth(month)}
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    {formatMonthInline(month, locale)}
                  </Link>
                </Fragment>
              ))}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
