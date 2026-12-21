import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { IncomeCommitmentCard } from "./income-commitment-card";

const query = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isLoading: false,
  isError: false,
  ...over,
});

vi.mock("../api/use-income-commitment", () => ({
  useIncomeCommitment: vi.fn(() => query()),
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (n: number) => `R$${n}`,
}));

import { useIncomeCommitment } from "../api/use-income-commitment";
const mockUse = vi.mocked(useIncomeCommitment);

const data = {
  fromMonth: "2026-06",
  months: [
    {
      month: "2026-06",
      expectedIncome: 5000,
      installmentCommitted: 1000,
      recurringCommitted: 1500,
      committed: 2500,
      free: 2500,
      committedPct: 50,
    },
    {
      month: "2026-07",
      expectedIncome: 5000,
      installmentCommitted: 1000,
      recurringCommitted: 0,
      committed: 1000,
      free: 4000,
      committedPct: 20,
    },
  ],
  totalExpectedIncome: 10000,
  totalCommitted: 3500,
  totalInstallmentCommitted: 2000,
  totalRecurringCommitted: 1500,
  averageCommittedPct: 35,
  installments: [
    {
      installmentPurchaseId: "ip1",
      title: "iPhone",
      remainingInstallments: 2,
      totalInHorizon: 2000,
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockUse.mockReturnValue(query() as any);
});

describe("IncomeCommitmentCard", () => {
  it("renders the committed share, drivers and installment breakdown", () => {
    mockUse.mockReturnValue(query({ data }) as any);
    render(<IncomeCommitmentCard from="2026-06" />);
    expect(screen.getByText("35%")).toBeInTheDocument();
    expect(screen.getByText("June 2026")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("Up to 30%: comfortable · from 50%: tight")).toBeInTheDocument();
    expect(screen.getByText("iPhone")).toBeInTheDocument();
  });

  it("offers a retry when the commitments fail to load", () => {
    const refetch = vi.fn();
    mockUse.mockReturnValue(query({ isError: true, refetch }) as any);
    render(<IncomeCommitmentCard from="2026-06" />);
    expect(screen.getByText("Couldn't load your commitments right now.")).toBeInTheDocument();
    screen.getByRole("button", { name: "Try again" }).click();
    expect(refetch).toHaveBeenCalled();
  });

  it("shows an empty state when nothing is committed", () => {
    mockUse.mockReturnValue(
      query({
        data: {
          ...data,
          totalInstallmentCommitted: 0,
          totalRecurringCommitted: 0,
          installments: [],
        },
      }) as any,
    );
    render(<IncomeCommitmentCard from="2026-06" />);
    expect(screen.getByText(/nothing committed yet/i)).toBeInTheDocument();
  });

  it("shows a loading state", () => {
    mockUse.mockReturnValue(query({ isLoading: true }) as any);
    render(<IncomeCommitmentCard from="2026-06" />);
    // No accessible handle: the busy region holds only decorative skeleton bars, no role or text.
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });

  it("shows an error state", () => {
    mockUse.mockReturnValue(query({ isError: true }) as any);
    render(<IncomeCommitmentCard from="2026-06" />);
    expect(screen.getByText(/couldn't load your commitments/i)).toBeInTheDocument();
  });
});
