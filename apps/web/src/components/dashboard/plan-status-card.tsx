"use client";

import { useTranslations } from "next-intl";
import { IconCircleCheck as CircleCheck } from "@tabler/icons-react";
import { Card, CardContent } from "@/components/ui/card";
import type { PlanStatusItem } from "./plan-status";
import { PlanStatusRow } from "./plan-status-row";

/**
 * "Como está o plano" — the second question the dashboard answers, next to the
 * allowance: what in this month's plan needs a look, each linking to where it's
 * fixed. When nothing does, it says so in one line.
 */
export function PlanStatusCard({ items }: { items: PlanStatusItem[] }) {
  const t = useTranslations("dashboard");
  const onTrack = items.length === 0;

  return (
    <Card className="animate-fade-up">
      <CardContent className="p-5">
        <h3 className="text-sm font-medium text-muted-foreground">{t("planTitle")}</h3>
        {onTrack ? (
          <div className="mt-3 flex items-start gap-2.5">
            <CircleCheck
              aria-hidden
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
            />
            <div>
              <p className="font-semibold">{t("planOnTrack")}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{t("planOnTrackDesc")}</p>
            </div>
          </div>
        ) : (
          <ul className="mt-2 space-y-0.5">
            {items.map((item) => (
              <PlanStatusRow
                key={item.kind === "budgetOver" ? `${item.kind}-${item.budgetGroupId}` : item.kind}
                item={item}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
