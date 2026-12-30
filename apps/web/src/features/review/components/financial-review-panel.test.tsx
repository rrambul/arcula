import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMonthStore } from "@/lib/stores/month-store";
import { render, screen } from "@testing-library/react";
import { FinancialReviewPanel } from "./financial-review-panel";

const ai = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isFetching: false,
  isError: false,
  isUnavailable: false,
  hasResult: false,
  generate: vi.fn(),
  ...over,
});

vi.mock("../api/use-review", () => ({ useReview: vi.fn(() => ai()) }));
import { useReview } from "../api/use-review";
const mockUseReview = vi.mocked(useReview);

const review = (over: Record<string, unknown> = {}) => ({
  month: "2026-06",
  monthsAnalyzed: ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"],
  analysis: ["Expenses grew 12% since January"],
  predictions: ["Food is on track to reach R$1.500 by August"],
  optimizations: [
    { title: "Trim delivery", detail: "Back to the April level", estimatedMonthlySaving: 250 },
    {
      title: "Review subscriptions",
      detail: "Three grew this semester",
      estimatedMonthlySaving: null,
    },
  ],
  watchouts: [{ title: "Parcela creep", detail: "Installments now 30% of expenses" }],
  generatedAt: "",
  ...over,
});

beforeEach(() => {
  useMonthStore.setState({ picked: "2026-06" });
  vi.clearAllMocks();
  mockUseReview.mockReturnValue(ai());
});

describe("FinancialReviewPanel", () => {
  it("shows the generate prompt when there is no result", () => {
    render(<FinancialReviewPanel />);
    expect(screen.getByRole("button", { name: /generate review/i })).toBeInTheDocument();
  });

  it("renders all four sections from a persisted review", () => {
    mockUseReview.mockReturnValue(ai({ data: review(), hasResult: true }));
    render(<FinancialReviewPanel />);
    expect(screen.getByText("Expenses grew 12% since January")).toBeInTheDocument();
    expect(screen.getByText("Food is on track to reach R$1.500 by August")).toBeInTheDocument();
    expect(screen.getByText("Trim delivery")).toBeInTheDocument();
    expect(screen.getByText("Parcela creep")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /generate review/i })).not.toBeInTheDocument();
  });

  it("says a section has nothing instead of showing a card with only its title", () => {
    mockUseReview.mockReturnValue(
      ai({ data: review({ predictions: [], watchouts: [] }), hasResult: true }),
    );
    render(<FinancialReviewPanel />);
    expect(screen.getAllByText("Nothing to show here this time.")).toHaveLength(2);
    expect(screen.getByText("Expenses grew 12% since January")).toBeInTheDocument();
  });

  it("shows a saving badge only for quantified optimizations", () => {
    mockUseReview.mockReturnValue(ai({ data: review(), hasResult: true }));
    render(<FinancialReviewPanel />);
    const badges = screen.getAllByText(/\/month|\/mês/i);
    expect(badges).toHaveLength(1);
  });

  it("shows the analyzed period in words, when it was generated, and a regenerate button", () => {
    mockUseReview.mockReturnValue(
      ai({ data: review({ generatedAt: "2026-06-14T13:05:00.000Z" }), hasResult: true }),
    );
    render(<FinancialReviewPanel />);
    expect(screen.getByText(/Based on January 2026 to June 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/2026-01/)).not.toBeInTheDocument();
    expect(screen.getByText(/^Generated /)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /regenerate/i })).toBeInTheDocument();
  });

  it("says AI is unavailable without a retry when the server answers 503", () => {
    mockUseReview.mockReturnValue(ai({ isError: true, isUnavailable: true }));
    render(<FinancialReviewPanel />);
    expect(screen.getByText(/ai is unavailable right now/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /try again/i })).not.toBeInTheDocument();
  });

  it("says generating takes a few seconds while it runs", () => {
    mockUseReview.mockReturnValue(ai({ isFetching: true }));
    render(<FinancialReviewPanel />);
    expect(screen.getByRole("status")).toHaveTextContent(/takes a few seconds/i);
  });

  it("shows an empty state when the review has no items", () => {
    mockUseReview.mockReturnValue(
      ai({
        data: review({ analysis: [], predictions: [], optimizations: [], watchouts: [] }),
        hasResult: true,
      }),
    );
    render(<FinancialReviewPanel />);
    expect(screen.getByText(/not enough data/i)).toBeInTheDocument();
  });

  it("shows a loading state while fetching", () => {
    mockUseReview.mockReturnValue(ai({ isFetching: true }));
    render(<FinancialReviewPanel />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Generating… this takes a few seconds.");
    expect(status.parentElement).toHaveAttribute("aria-busy", "true");
  });

  it("shows an error state with retry", () => {
    mockUseReview.mockReturnValue(ai({ isError: true }));
    render(<FinancialReviewPanel />);
    expect(screen.getByText(/couldn't generate/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
