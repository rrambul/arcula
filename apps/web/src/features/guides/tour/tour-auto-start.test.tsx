import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, act } from "@testing-library/react";
import { track } from "@/lib/analytics";

vi.mock("@/lib/analytics", () => ({
  track: vi.fn(),
}));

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

const hasSeenTour = vi.fn(() => false);
const seenState = { hydrated: true };
vi.mock("./use-seen-tours", () => ({
  useSeenTours: () => ({ hasSeenTour, markTourSeen: vi.fn(), hydrated: seenState.hydrated }),
}));

const nudgesEnabled = { value: true };
vi.mock("../use-guide-nudges", () => ({
  useGuideNudgesEnabled: () => ({ enabled: nudgesEnabled.value, setEnabled: vi.fn() }),
}));

import { TourAutoStart } from "./tour-auto-start";

/** Flush the requestAnimationFrame the component schedules. */
async function flushRaf() {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
}

describe("TourAutoStart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hasSeenTour.mockReturnValue(false);
    nudgesEnabled.value = true;
    seenState.hydrated = true;
  });

  it("renders nothing", () => {
    const { container } = render(<TourAutoStart tourId="import" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("starts the tour when unseen and tips are enabled", async () => {
    render(<TourAutoStart tourId="import" />);
    await flushRaf();
    expect(startTour).toHaveBeenCalledWith("import");
  });

  it("tracks guide_tour_started with source auto when it starts", async () => {
    render(<TourAutoStart tourId="import" />);
    await flushRaf();
    expect(track).toHaveBeenCalledWith("guide_tour_started", {
      tour: "import",
      source: "auto",
    });
  });

  it("does NOT track when the tour was already seen", async () => {
    hasSeenTour.mockReturnValue(true);
    render(<TourAutoStart tourId="import" />);
    await flushRaf();
    expect(track).not.toHaveBeenCalled();
  });

  it("does NOT start when the tour was already seen", async () => {
    hasSeenTour.mockReturnValue(true);
    render(<TourAutoStart tourId="import" />);
    await flushRaf();
    expect(startTour).not.toHaveBeenCalled();
  });

  it("does NOT start when feature tips are disabled", async () => {
    nudgesEnabled.value = false;
    render(<TourAutoStart tourId="import" />);
    await flushRaf();
    expect(startTour).not.toHaveBeenCalled();
  });

  it("does NOT start before the seen-set has hydrated from localStorage", async () => {
    // Before hydration hasSeenTour can't be trusted (empty initial state), so
    // the tour must hold — otherwise it re-fires on every visit.
    seenState.hydrated = false;
    render(<TourAutoStart tourId="import" />);
    await flushRaf();
    expect(startTour).not.toHaveBeenCalled();
  });
});
