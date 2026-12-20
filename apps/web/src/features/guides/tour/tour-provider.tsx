"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { track } from "@/lib/analytics";
import { TOURS } from "./tour-content";
import { useSeenTours } from "./use-seen-tours";
import { TourOverlay } from "./tour-overlay";

export interface TourContextValue {
  /** Begin a tour by id: sets it active, resets to step 0, marks it seen. */
  startTour: (id: string) => void;
  /** Advance, or end if already on the last step. */
  next: () => void;
  /** Step back, floored at the first step. */
  back: () => void;
  /** Close the tour. */
  end: () => void;
  activeTourId: string | null;
  stepIndex: number;
  isActive: boolean;
}

const TourContext = createContext<TourContextValue | null>(null);

/**
 * Hosts the coachmark tour state and renders the body-portaled overlay while a
 * tour is active. Mount it as an ancestor of every surface that can launch a
 * tour (the dashboard tree and the deep-linked guide dialog).
 */
export function TourProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const { markTourSeen } = useSeenTours();
  const [activeTourId, setActiveTourId] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const tour = activeTourId ? TOURS[activeTourId] : undefined;
  const steps = tour ? (locale.startsWith("pt") ? tour.pt.steps : tour.en.steps) : [];

  const end = useCallback(() => {
    // Ending before the last step is a skip; completion calls end() from the
    // last step, where this guard is false, so the two never double-fire.
    if (activeTourId && stepIndex < steps.length - 1) {
      track("guide_tour_skipped", {
        tour: activeTourId,
        step: stepIndex + 1,
        total: steps.length,
      });
    }
    setActiveTourId(null);
    setStepIndex(0);
  }, [activeTourId, stepIndex, steps.length]);

  const startTour = useCallback(
    (id: string) => {
      if (!TOURS[id]) return;
      setActiveTourId(id);
      setStepIndex(0);
      markTourSeen(id);
    },
    [markTourSeen],
  );

  const next = useCallback(() => {
    // Read stepIndex directly (not inside the updater) so track() stays out of
    // the state updater and never double-counts under StrictMode.
    if (stepIndex >= steps.length - 1) {
      track("guide_tour_completed", { tour: activeTourId, total: steps.length });
      end();
    } else {
      track("guide_tour_step", {
        tour: activeTourId,
        step: stepIndex + 2,
        total: steps.length,
      });
      setStepIndex(stepIndex + 1);
    }
  }, [stepIndex, steps.length, end, activeTourId]);

  const back = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const isActive = activeTourId !== null && steps.length > 0;

  const value = useMemo<TourContextValue>(
    () => ({ startTour, next, back, end, activeTourId, stepIndex, isActive }),
    [startTour, next, back, end, activeTourId, stepIndex, isActive],
  );

  return (
    <TourContext.Provider value={value}>
      {children}
      {isActive && (
        <TourOverlay steps={steps} stepIndex={stepIndex} onNext={next} onBack={back} onEnd={end} />
      )}
    </TourContext.Provider>
  );
}

/** Access the active tour controls. Throws if no TourProvider is mounted. */
export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error("useTour must be used within a <TourProvider>");
  }
  return ctx;
}
