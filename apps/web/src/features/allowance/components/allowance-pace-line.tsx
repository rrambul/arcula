"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { paceCopy } from "../lib/allowance-card";
import type { PaceWindow } from "../lib/use-pace-end-day";

interface AllowancePaceLineProps {
  stillAvailable: number;
  pace: PaceWindow | null;
  dailyPace: number | null;
}

/** The line under the headline: the overspend, the daily pace, or that the month is closed. */
export function AllowancePaceLine({ stillAvailable, pace, dailyPace }: AllowancePaceLineProps) {
  const t = useTranslations("allowance");
  const copy = paceCopy(stillAvailable, pace, dailyPace);

  const text = (() => {
    switch (copy.key) {
      case "overspent":
        return t("overspent", { amount: formatCurrency(copy.amount) });
      case "pace":
        return t("pace", { amount: formatCurrency(copy.amount), days: copy.days });
      case "paceUntil":
        return t("paceUntil", {
          amount: formatCurrency(copy.amount),
          days: copy.days,
          day: copy.day,
        });
      case "monthClosed":
        return t("monthClosed");
    }
  })();

  return <p className="mt-2 text-xs text-muted-foreground">{text}</p>;
}
