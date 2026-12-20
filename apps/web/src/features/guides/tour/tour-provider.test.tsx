import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { track } from "@/lib/analytics";

vi.mock("@/lib/analytics", () => ({
  track: vi.fn(),
}));

// These tests exercise the REAL provider + overlay (the global stub in
// vitest.setup.ts replaces useTour for *consumers*; here we want the genuine
// state machine and visual layer).
vi.unmock("@/features/guides/tour/tour-provider");

import { TourProvider, useTour } from "./tour-provider";

/** A tiny launcher so a test can drive the provider's public API. */
function Launcher({ tourId = "import" }: { tourId?: string }) {
  const { startTour, isActive, activeTourId, stepIndex } = useTour();
  return (
    <div>
      <button onClick={() => startTour(tourId)}>start</button>
      <span data-testid="state">
        {isActive ? "active" : "idle"}:{activeTourId ?? "none"}:{stepIndex}
      </span>
    </div>
  );
}

function renderTour(ui?: React.ReactNode) {
  return render(<TourProvider>{ui ?? <Launcher />}</TourProvider>);
}

describe("TourProvider / TourOverlay", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("throws if useTour is used with no provider", () => {
    function Bare() {
      useTour();
      return null;
    }
    // Silence the expected React error boundary noise.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Bare />)).toThrow(/must be used within a <TourProvider>/);
    spy.mockRestore();
  });

  it("renders nothing until a tour is started", () => {
    renderTour();
    expect(screen.queryByTestId("tour-overlay")).not.toBeInTheDocument();
  });

  it("starts a tour: renders step 1 and the progress line", () => {
    renderTour();
    fireEvent.click(screen.getByText("start"));

    expect(screen.getByTestId("tour-overlay")).toBeInTheDocument();
    expect(screen.getByText("Pick your statement")).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 4")).toBeInTheDocument();
  });

  it("Next advances and Back returns", () => {
    renderTour();
    fireEvent.click(screen.getByText("start"));

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Tie it to a card (optional)")).toBeInTheDocument();
    expect(screen.getByText("Step 2 of 4")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("Pick your statement")).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 4")).toBeInTheDocument();
  });

  it("Done on the last step ends the tour", () => {
    renderTour();
    fireEvent.click(screen.getByText("start"));

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    // Step 4 of 4 — the action button reads "Done".
    expect(screen.getByText("Step 4 of 4")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.queryByTestId("tour-overlay")).not.toBeInTheDocument();
  });

  it("Escape ends the tour and restores focus to the launcher", () => {
    renderTour();
    const startBtn = screen.getByText("start");
    startBtn.focus();
    fireEvent.click(startBtn);
    expect(screen.getByTestId("tour-overlay")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByTestId("tour-overlay")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(startBtn);
  });

  it("a step with an ABSENT anchor renders a centered card without crashing", () => {
    // The import tour's last step has no anchor; the others' anchors aren't in
    // the DOM here either, so every step gracefully centers. Step 1 still shows.
    renderTour();
    fireEvent.click(screen.getByText("start"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Pick your statement")).toBeInTheDocument();
  });

  it("startTour marks the tour seen in localStorage", () => {
    renderTour();
    fireEvent.click(screen.getByText("start"));

    const raw = window.localStorage.getItem("arcula:guides:tours-seen");
    expect(JSON.parse(raw!)).toContain("import");
  });

  it("tracks guide_tour_step when advancing to the next step", () => {
    renderTour();
    fireEvent.click(screen.getByText("start"));

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(track).toHaveBeenCalledWith("guide_tour_step", {
      tour: "import",
      step: 2,
      total: 4,
    });
  });

  it("tracks guide_tour_completed (and not skipped) when finishing on the last step", () => {
    renderTour();
    fireEvent.click(screen.getByText("start"));

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    expect(track).toHaveBeenCalledWith("guide_tour_completed", {
      tour: "import",
      total: 4,
    });
    expect(track).not.toHaveBeenCalledWith("guide_tour_skipped", expect.anything());
  });

  it("tracks guide_tour_skipped (and not completed) when ending before the last step", () => {
    renderTour();
    fireEvent.click(screen.getByText("start"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    fireEvent.keyDown(document, { key: "Escape" });

    expect(track).toHaveBeenCalledWith("guide_tour_skipped", {
      tour: "import",
      step: 2,
      total: 4,
    });
    expect(track).not.toHaveBeenCalledWith("guide_tour_completed", expect.anything());
  });
});
