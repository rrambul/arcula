"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { useTour } from "./tour-provider";
import { useSeenTours } from "./use-seen-tours";
import { useGuideNudgesEnabled } from "../use-guide-nudges";

/**
 * Fires a coachmark tour on first visit to its page, once per browser. Renders
 * nothing. Mount it in the route page.tsx (not inside the wizard/list) so the
 * feature components' unit tests stay untouched. Skips when the tour was already
 * seen or when the user has turned feature tips off.
 */
export function TourAutoStart({ tourId }: { tourId: string }) {
  const { startTour } = useTour();
  const { hasSeenTour, hydrated } = useSeenTours();
  const { enabled } = useGuideNudgesEnabled();

  useEffect(() => {
    // Wait for the seen-set to load from localStorage. Before hydration it is
    // an empty set, so hasSeenTour(tourId) is always false — deciding now would
    // re-fire the tour on every visit even after it's been seen.
    if (!hydrated) return;
    if (hasSeenTour(tourId) || !enabled) return;
    // Wait a frame so the page's anchors are mounted before we measure them.
    const id = requestAnimationFrame(() => {
      if (!hasSeenTour(tourId)) {
        track("guide_tour_started", { tour: tourId, source: "auto" });
        startTour(tourId);
      }
    });
    return () => cancelAnimationFrame(id);
    // Decide once, keyed on hydration: `hydrated` flips false→true exactly once
    // (with the persisted state loaded), so this runs at most once for real. We
    // deliberately don't depend on hasSeenTour/enabled, so a later skip or a
    // tips-toggle can't re-fire a tour the user just dismissed.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- decides once on hydration, see above; hasSeenTour/enabled must not re-fire a dismissed tour
  }, [tourId, hydrated]);

  return null;
}
