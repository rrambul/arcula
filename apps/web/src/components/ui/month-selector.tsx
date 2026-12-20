"use client";

import { useEffect } from "react";
import {
  IconChevronLeft as ChevronLeft,
  IconChevronRight as ChevronRight,
} from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formatMonthLabel } from "@/lib/month-label";
import { currentMonth, shiftMonth, useSelectedMonth, useSetMonth } from "@/lib/stores/month-store";

/** Typing in a field must not change the month. */
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

/**
 * Steps the app-wide selected month (see `useMonthStore`). `[` and `]` step it
 * from the keyboard, and a "this month" button appears once you have moved
 * away, so browsing months always has a one-click way back.
 */
export function MonthSelector() {
  const month = useSelectedMonth();
  const setMonth = useSetMonth();
  const t = useTranslations("common");
  const locale = useLocale();
  const isCurrent = month === currentMonth();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isEditable(e.target)) return;
      if (e.key === "[") setMonth(shiftMonth(month, -1));
      else if (e.key === "]") setMonth(shiftMonth(month, 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [month, setMonth]);

  return (
    <div className="flex items-center gap-2">
      {!isCurrent && (
        <Button
          variant="ghost"
          size="sm"
          className="min-h-11 sm:min-h-0"
          onClick={() => setMonth(currentMonth())}
        >
          {t("thisMonth")}
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        className="min-h-11 min-w-11 sm:min-h-0 sm:min-w-0"
        aria-label={t("previousMonth")}
        aria-keyshortcuts="["
        onClick={() => setMonth(shiftMonth(month, -1))}
      >
        <ChevronLeft aria-hidden className="h-4 w-4" />
      </Button>
      <span
        aria-live="polite"
        className="min-w-[110px] text-center text-sm font-medium sm:min-w-[140px]"
      >
        {formatMonthLabel(month, locale)}
      </span>
      <Button
        variant="outline"
        size="sm"
        className="min-h-11 min-w-11 sm:min-h-0 sm:min-w-0"
        aria-label={t("nextMonth")}
        aria-keyshortcuts="]"
        onClick={() => setMonth(shiftMonth(month, 1))}
      >
        <ChevronRight aria-hidden className="h-4 w-4" />
      </Button>
    </div>
  );
}
