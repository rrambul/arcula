import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMonthStore } from "@/lib/stores/month-store";
import { render, screen } from "@testing-library/react";
import { HealthScoreCard } from "./health-score-card";

const ai = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isFetching: false,
  isError: false,
  isUnavailable: false,
  hasResult: false,
  generate: vi.fn(),
  ...over,
});

vi.mock("../api/use-health-score", () => ({ useHealthScore: vi.fn(() => ai()) }));
import { useHealthScore } from "../api/use-health-score";
const mockUseHealthScore = vi.mocked(useHealthScore);

beforeEach(() => {
  useMonthStore.setState({ picked: "2026-06" });
  vi.clearAllMocks();
  mockUseHealthScore.mockReturnValue(ai());
});

const scoreData = {
  month: "2026-06",
  score: 82,
  rating: "excellent" as const,
  components: [
    { key: "savings", score: 100 },
    { key: "bills", score: 64 },
  ],
  summary: "You saved a healthy share this month.",
  generatedAt: "",
};

describe("HealthScoreCard", () => {
  it("shows the analyze prompt when there is no result", () => {
    render(<HealthScoreCard />);
    expect(screen.getByRole("button", { name: /analyze/i })).toBeInTheDocument();
  });

  it("renders the persisted score, rating, components and summary automatically", () => {
    mockUseHealthScore.mockReturnValue(ai({ data: scoreData, hasResult: true }));
    render(<HealthScoreCard />);
    expect(screen.getByText("82")).toBeInTheDocument();
    expect(screen.getByText("Excellent")).toBeInTheDocument();
    expect(screen.getByText("Savings rate")).toBeInTheDocument();
    expect(screen.getByText("Bill health")).toBeInTheDocument();
    expect(screen.getByText("You saved a healthy share this month.")).toBeInTheDocument();
  });

  it("shows a loading state while fetching", () => {
    mockUseHealthScore.mockReturnValue(ai({ isFetching: true }));
    render(<HealthScoreCard />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Generating… this takes a few seconds.");
    expect(status.parentElement).toHaveAttribute("aria-busy", "true");
  });

  it("shows an error state with retry", () => {
    mockUseHealthScore.mockReturnValue(ai({ isError: true }));
    render(<HealthScoreCard />);
    expect(screen.getByText(/couldn't compute your score/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("names each component's progress bar after its label", () => {
    mockUseHealthScore.mockReturnValue(ai({ data: scoreData, hasResult: true }));
    render(<HealthScoreCard />);
    expect(screen.getByRole("progressbar", { name: "Savings rate" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
    expect(screen.getByRole("progressbar", { name: "Bill health" })).toBeInTheDocument();
  });
});
