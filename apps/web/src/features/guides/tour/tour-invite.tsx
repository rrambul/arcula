"use client";

import { useTranslations } from "next-intl";
import { IconRoute as Route, IconX as X } from "@tabler/icons-react";
import { useTour } from "./tour-provider";
import { useSeenTours } from "./use-seen-tours";
import { TOURS } from "./tour-content";
import { useFeatureToursEnabled } from "../use-feature-tours";

/**
 * A quiet "Take the tour" chip for a page that has a coachmark tour. A tour
 * never starts on its own: it dimmed the page and covered the very fields it
 * was about on a first visit. The chip goes away once the tour is taken or
 * dismissed (both mark it seen), and never shows with feature tours turned off
 * in Settings. Waits for the persisted state, so a seen tour never flashes it.
 */
export function TourInvite({ tourId }: { tourId: string }) {
  const t = useTranslations("guides");
  const { startTour, isActive } = useTour();
  const { hasSeenTour, markTourSeen, hydrated } = useSeenTours();
  const { enabled } = useFeatureToursEnabled();

  if (!TOURS[tourId] || !hydrated || !enabled || isActive || hasSeenTour(tourId)) return null;

  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-background text-xs font-medium text-muted-foreground">
      <button
        type="button"
        onClick={() => startTour(tourId)}
        // On a phone the chip shares the title row: "Tour" there, the full
        // words from sm up. The name always holds what is shown.
        aria-label={t("replayTour")}
        className="inline-flex h-7 items-center gap-1.5 rounded-l-full pl-2.5 pr-1.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Route aria-hidden className="size-3.5" />
        <span className="sm:hidden">{t("tourShort")}</span>
        <span className="hidden sm:inline">{t("replayTour")}</span>
      </button>
      <button
        type="button"
        onClick={() => markTourSeen(tourId)}
        aria-label={t("dismissTour")}
        className="grid size-7 place-items-center rounded-r-full transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </span>
  );
}
