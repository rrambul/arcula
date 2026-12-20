import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, act, waitFor } from "@testing-library/react";

/**
 * Regression coverage for the "tour re-shows on every visit" bug: exercises the
 * REAL localStorage-backed useSeenTours + useGuideNudgesEnabled (only the tour
 * engine is stubbed), so the async hydration timing that the unit test mocks
 * away is actually exercised.
 */
const startTour = vi.fn();
vi.mock("./tour-provider", () => ({
  useTour: () => ({
    startTour,
    next: vi.fn(),
    back: vi.fn(),
    end: vi.fn(),
    activeTourId: null,
    stepIndex: 0,
    isActive: false,
  }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

import { TourAutoStart } from "./tour-auto-start";

const SEEN_KEY = "arcula:guides:tours-seen";

/** Let the hydration effect, its re-render, and the scheduled rAF all settle. */
async function settle() {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
  }
}

describe("TourAutoStart with the real seen-tours store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("does NOT re-fire a tour already recorded in localStorage", async () => {
    localStorage.setItem(SEEN_KEY, JSON.stringify(["installments"]));
    render(<TourAutoStart tourId="installments" />);
    await settle();
    expect(startTour).not.toHaveBeenCalled();
  });

  it("fires once on the first visit when nothing is recorded", async () => {
    render(<TourAutoStart tourId="installments" />);
    await settle();
    await waitFor(() => expect(startTour).toHaveBeenCalledWith("installments"));
  });
});
