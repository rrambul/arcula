import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMonthStore } from "@/lib/stores/month-store";
import { render, screen } from "@testing-library/react";
import { InsightsCard } from "./insights-card";

const ai = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isFetching: false,
  isError: false,
  isUnavailable: false,
  hasResult: false,
  generate: vi.fn(),
  ...over,
});

vi.mock("../api/use-insights", () => ({ useInsights: vi.fn(() => ai()) }));
import { useInsights } from "../api/use-insights";
const mockUseInsights = vi.mocked(useInsights);

beforeEach(() => {
  useMonthStore.setState({ picked: "2026-06" });
  vi.clearAllMocks();
  mockUseInsights.mockReturnValue(ai());
});

describe("InsightsCard", () => {
  it("shows the generate prompt when there is no result", () => {
    render(<InsightsCard />);
    expect(screen.getByRole("button", { name: /generate insights/i })).toBeInTheDocument();
  });

  it("renders the persisted insights automatically (no click needed)", () => {
    mockUseInsights.mockReturnValue(
      ai({
        data: {
          month: "2026-06",
          insights: ["You saved R$2.000", "Food is your top category"],
          generatedAt: "",
        },
        hasResult: true,
      }),
    );
    render(<InsightsCard />);
    expect(screen.getByText("You saved R$2.000")).toBeInTheDocument();
    expect(screen.getByText("Food is your top category")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /generate insights/i })).not.toBeInTheDocument();
  });

  it("shows a loading state while fetching", () => {
    mockUseInsights.mockReturnValue(ai({ isFetching: true }));
    render(<InsightsCard />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Generating… this takes a few seconds.");
    expect(status.parentElement).toHaveAttribute("aria-busy", "true");
  });

  it("shows an error state with retry", () => {
    mockUseInsights.mockReturnValue(ai({ isError: true }));
    render(<InsightsCard />);
    expect(screen.getByText(/couldn't generate insights/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
