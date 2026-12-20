import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FeatureGuideDialog } from "./feature-guide-dialog";
import { useTour } from "./tour";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockTrack = vi.fn();
vi.mock("@/lib/analytics", () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}));

// useTour is globally stubbed (vitest.setup.ts); grab a handle so we can read
// startTour calls. Re-stub per-test to keep the mock fresh.
const mockStartTour = vi.fn();
const mockUseTour = vi.mocked(useTour);

describe("FeatureGuideDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseTour.mockReturnValue({
      startTour: mockStartTour,
      next: vi.fn(),
      back: vi.fn(),
      end: vi.fn(),
      activeTourId: null,
      stepIndex: 0,
      isActive: false,
    });
  });

  it("returns null for an unknown guide key", () => {
    const { container } = render(
      <FeatureGuideDialog guideKey="nope" open onOpenChange={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the title, purpose and key actions", () => {
    render(<FeatureGuideDialog guideKey="transactions" open onOpenChange={vi.fn()} />);

    expect(screen.getByText("Transactions")).toBeInTheDocument();
    expect(screen.getByText(/Your monthly ledger of income and expenses/i)).toBeInTheDocument();
    expect(screen.getByText("What you can do")).toBeInTheDocument();
    expect(
      screen.getByText(/Choose expense or income first, then pick a category/i),
    ).toBeInTheDocument();
  });

  it("renders tips and faqs when present", () => {
    render(<FeatureGuideDialog guideKey="transactions" open onOpenChange={vi.fn()} />);

    expect(screen.getByText("Tips")).toBeInTheDocument();
    expect(screen.getByText("Common questions")).toBeInTheDocument();
    expect(screen.getByText(/What does .planned. vs .paid\/received. mean\?/i)).toBeInTheDocument();
  });

  it("navigates and closes when the Try it button is clicked", () => {
    const onOpenChange = vi.fn();
    render(<FeatureGuideDialog guideKey="transactions" open onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Add a transaction" }));

    expect(mockPush).toHaveBeenCalledWith("/transactions?new=1");
    expect(mockTrack).toHaveBeenCalledWith("guide_try_it", { feature: "transactions" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("groups the suggested-question chips under an Ask the assistant label", () => {
    render(<FeatureGuideDialog guideKey="transactions" open onOpenChange={vi.fn()} />);

    expect(screen.getByRole("group", { name: "Ask the assistant" })).toBeInTheDocument();
  });

  it("renders the Ask the assistant block with suggested-question chips", () => {
    render(<FeatureGuideDialog guideKey="transactions" open onOpenChange={vi.fn()} />);

    expect(screen.getByText("Ask the assistant")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "How much did I spend last month?" }),
    ).toBeInTheDocument();
  });

  it("clicking a chip pushes to /chat?ask=<encoded>, tracks, and closes", () => {
    const onOpenChange = vi.fn();
    render(<FeatureGuideDialog guideKey="transactions" open onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole("button", { name: "How much did I spend last month?" }));

    expect(mockPush).toHaveBeenCalledWith(
      `/chat?ask=${encodeURIComponent("How much did I spend last month?")}`,
    );
    expect(mockTrack).toHaveBeenCalledWith("guide_ask_assistant", {
      feature: "transactions",
      question: "How much did I spend last month?",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("omits the Try it button when the guide has no tryIt", () => {
    render(<FeatureGuideDialog guideKey="investments" open onOpenChange={vi.fn()} />);

    expect(screen.getByText("Investments")).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /add/i })).not.toBeInTheDocument();
  });

  it("shows a Take the tour button for a guide with a tour and starts it", () => {
    const onOpenChange = vi.fn();
    render(<FeatureGuideDialog guideKey="import" open onOpenChange={onOpenChange} />);

    const tourBtn = screen.getByRole("button", { name: "Take the tour" });
    expect(tourBtn).toBeInTheDocument();

    fireEvent.click(tourBtn);

    expect(mockStartTour).toHaveBeenCalledWith("import");
    expect(mockTrack).toHaveBeenCalledWith("guide_tour_started", {
      feature: "import",
      tour: "import",
      source: "dialog",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("omits the Take the tour button for a guide without a tour", () => {
    render(<FeatureGuideDialog guideKey="transactions" open onOpenChange={vi.fn()} />);

    expect(screen.queryByRole("button", { name: "Take the tour" })).not.toBeInTheDocument();
  });
});
