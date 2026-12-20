import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMonthStore } from "@/lib/stores/month-store";
import { render, screen } from "@testing-library/react";
import { AnomaliesCard } from "./anomalies-card";

const ai = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isFetching: false,
  isError: false,
  isUnavailable: false,
  hasResult: false,
  generate: vi.fn(),
  ...over,
});

vi.mock("../api/use-anomalies", () => ({ useAnomalies: vi.fn(() => ai()) }));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (n: number) => `R$${n}`,
}));

import { useAnomalies } from "../api/use-anomalies";
const mockUseAnomalies = vi.mocked(useAnomalies);

const data = {
  month: "2026-06",
  generatedAt: "",
  anomalies: [
    {
      transactionId: "t1",
      type: "duplicate" as const,
      severity: "warning" as const,
      title: "Spotify",
      amount: 20,
      message: "Possible duplicate charge.",
    },
    {
      transactionId: "t2",
      type: "high_amount" as const,
      severity: "info" as const,
      title: "Big dinner",
      amount: 300,
      message: "Higher than usual for Food.",
    },
  ],
};

beforeEach(() => {
  useMonthStore.setState({ picked: "2026-06" });
  vi.clearAllMocks();
  mockUseAnomalies.mockReturnValue(ai());
});

describe("AnomaliesCard", () => {
  it("shows the scan prompt when there is no result", () => {
    render(<AnomaliesCard />);
    expect(screen.getByRole("button", { name: /scan transactions/i })).toBeInTheDocument();
  });

  it("renders persisted anomalies with title, amount and message", () => {
    mockUseAnomalies.mockReturnValue(ai({ data, hasResult: true }));
    render(<AnomaliesCard />);
    expect(screen.getByText("Spotify")).toBeInTheDocument();
    expect(screen.getByText("R$300")).toBeInTheDocument();
    expect(screen.getByText("Possible duplicate charge.")).toBeInTheDocument();
  });

  it("shows an all-clear state when there are no anomalies", () => {
    mockUseAnomalies.mockReturnValue(
      ai({ data: { month: "2026-06", anomalies: [], generatedAt: "" }, hasResult: true }),
    );
    render(<AnomaliesCard />);
    expect(screen.getByText(/no anomalies found/i)).toBeInTheDocument();
  });

  it("shows a loading state while scanning", () => {
    mockUseAnomalies.mockReturnValue(ai({ isFetching: true }));
    render(<AnomaliesCard />);
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });

  it("shows an error state with retry", () => {
    mockUseAnomalies.mockReturnValue(ai({ isError: true }));
    render(<AnomaliesCard />);
    expect(screen.getByText(/couldn't scan transactions/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("links each anomaly to the transactions page, searched for it", () => {
    mockUseAnomalies.mockReturnValue(ai({ data, hasResult: true }));
    render(<AnomaliesCard />);
    expect(screen.getByRole("link", { name: /spotify/i })).toHaveAttribute(
      "href",
      "/transactions?q=Spotify",
    );
    expect(screen.getByRole("link", { name: /big dinner/i })).toHaveAttribute(
      "href",
      "/transactions?q=Big%20dinner",
    );
  });
});
