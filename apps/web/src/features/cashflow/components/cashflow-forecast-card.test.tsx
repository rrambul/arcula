import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMonthStore } from "@/lib/stores/month-store";
import { render, screen } from "@testing-library/react";
import { CashflowForecastCard } from "./cashflow-forecast-card";

const ai = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isFetching: false,
  isError: false,
  isUnavailable: false,
  hasResult: false,
  generate: vi.fn(),
  ...over,
});

vi.mock("../api/use-cashflow-forecast", () => ({ useCashflowForecast: vi.fn(() => ai()) }));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (n: number) => `R$${n}`,
}));

import { useCashflowForecast } from "../api/use-cashflow-forecast";
const mockUse = vi.mocked(useCashflowForecast);

const data = {
  month: "2026-06",
  currentPosition: 1500,
  expectedInflows: 1500,
  expectedOutflows: 1000,
  projectedEndBalance: 2000,
  summary: "You're trending toward a healthy surplus.",
  generatedAt: "",
};

beforeEach(() => {
  useMonthStore.setState({ picked: "2026-06" });
  vi.clearAllMocks();
  mockUse.mockReturnValue(ai());
});

describe("CashflowForecastCard", () => {
  it("shows the project prompt when there is no result", () => {
    render(<CashflowForecastCard />);
    expect(screen.getByRole("button", { name: /project balance/i })).toBeInTheDocument();
  });

  it("renders the persisted balance, drivers and summary", () => {
    mockUse.mockReturnValue(ai({ data, hasResult: true }));
    render(<CashflowForecastCard />);
    expect(screen.getByText("R$2000")).toBeInTheDocument();
    expect(screen.getByText("+R$1500")).toBeInTheDocument();
    expect(screen.getByText("\u2212R$1000")).toBeInTheDocument();
    expect(screen.getByText("You're trending toward a healthy surplus.")).toBeInTheDocument();
  });

  it("shows expected bills in ink, keeping red for an end balance below zero", () => {
    mockUse.mockReturnValue(ai({ data: { ...data, projectedEndBalance: -300 }, hasResult: true }));
    render(<CashflowForecastCard />);
    expect(screen.getByText("\u2212R$1000")).not.toHaveClass("text-negative");
    expect(screen.getByText("R$-300")).toHaveClass("text-negative");
  });

  it("shows a loading state while projecting", () => {
    mockUse.mockReturnValue(ai({ isFetching: true }));
    render(<CashflowForecastCard />);
    // The "generating" notice sits inside the busy region.
    expect(screen.getByRole("status").closest('[aria-busy="true"]')).toBeInTheDocument();
  });

  it("shows an error state with retry", () => {
    mockUse.mockReturnValue(ai({ isError: true }));
    render(<CashflowForecastCard />);
    expect(screen.getByText(/couldn't project your balance/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
