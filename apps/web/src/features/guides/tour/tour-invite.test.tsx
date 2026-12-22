import { describe, it, expect, beforeEach, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithUser } from "@/test-utils";
import { useTour } from "./tour-provider";
import { TourInvite } from "./tour-invite";

const startTour = vi.fn();

function stubTour(isActive = false) {
  vi.mocked(useTour).mockReturnValue({
    startTour,
    next: vi.fn(),
    back: vi.fn(),
    end: vi.fn(),
    activeTourId: isActive ? "import" : null,
    stepIndex: 0,
    isActive,
  });
}

describe("TourInvite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    stubTour();
  });

  it("offers the tour without starting it", () => {
    renderWithUser(<TourInvite tourId="import" />);
    expect(screen.getByRole("button", { name: "Take the tour" })).toBeInTheDocument();
    expect(startTour).not.toHaveBeenCalled();
  });

  it('says just "Tour" on a phone and the full words from sm up', () => {
    renderWithUser(<TourInvite tourId="import" />);
    const button = screen.getByRole("button", { name: "Take the tour" });
    expect(button.querySelector(".sm\\:hidden")).toHaveTextContent("Tour");
    expect(button.querySelector(".hidden")).toHaveTextContent("Take the tour");
  });

  it("starts the tour when asked", async () => {
    const { user } = renderWithUser(<TourInvite tourId="import" />);
    await user.click(screen.getByRole("button", { name: "Take the tour" }));
    expect(startTour).toHaveBeenCalledWith("import");
  });

  it("goes away for good when dismissed", async () => {
    const { user, unmount } = renderWithUser(<TourInvite tourId="import" />);
    await user.click(screen.getByRole("button", { name: "Hide the tour" }));
    expect(screen.queryByRole("button", { name: "Take the tour" })).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem("arcula:guides:tours-seen")!)).toContain(
      "import",
    );
    unmount();
    renderWithUser(<TourInvite tourId="import" />);
    expect(screen.queryByRole("button", { name: "Take the tour" })).not.toBeInTheDocument();
  });

  it("stays hidden once the tour was seen", () => {
    window.localStorage.setItem("arcula:guides:tours-seen", JSON.stringify(["import"]));
    renderWithUser(<TourInvite tourId="import" />);
    expect(screen.queryByRole("button", { name: "Take the tour" })).not.toBeInTheDocument();
  });

  it("stays hidden with feature tours turned off in Settings", () => {
    window.localStorage.setItem("arcula:guides:tours", "false");
    renderWithUser(<TourInvite tourId="import" />);
    expect(screen.queryByRole("button", { name: "Take the tour" })).not.toBeInTheDocument();
  });

  it("hides while a tour runs, and for a tour that doesn't exist", () => {
    stubTour(true);
    const { unmount } = renderWithUser(<TourInvite tourId="import" />);
    expect(screen.queryByRole("button", { name: "Take the tour" })).not.toBeInTheDocument();
    unmount();
    stubTour();
    renderWithUser(<TourInvite tourId="nope" />);
    expect(screen.queryByRole("button", { name: "Take the tour" })).not.toBeInTheDocument();
  });
});
