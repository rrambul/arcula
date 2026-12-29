import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { TransactionType } from "@arcula/shared-types";
import { renderWithUser } from "@/test-utils";
import { useUiStore } from "@/lib/stores/ui-store";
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
  committedWithIncome: 3500,
  averageCommittedPct: 35,
  monthsWithoutIncome: [] as string[],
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

  it("flags only the months from the tight limit on", () => {
    mockUse.mockReturnValue(query({ data }) as any);
    render(<IncomeCommitmentCard from="2026-06" />);
    expect(screen.getByText("50%").parentElement).toHaveClass("text-negative");
    expect(screen.getByText("20%").parentElement).not.toHaveClass("text-negative");
    expect(screen.getByText("35%")).not.toHaveClass("text-negative");
  });

  it("draws committed money in the expense colour, red only past the month's income", () => {
    const [june] = data.months;
    mockUse.mockReturnValue(
      query({
        data: {
          ...data,
          months: [
            june,
            { ...june!, month: "2026-07", committed: 10000, committedPct: 200 },
            { ...june!, month: "2026-08", expectedIncome: 0, committedPct: null },
          ],
        },
      }) as any,
    );
    const { container } = render(<IncomeCommitmentCard from="2026-06" />);
    // No accessible handle: the bars are decorative, the rows state the figures.
    const widths = (selector: string) =>
      Array.from(container.querySelectorAll<HTMLElement>(selector), (el) => el.style.width);
    // The month with no income has the striped bar, so it is in neither list.
    expect(widths(".bg-series-expense")).toEqual(["50%", "50%"]);
    expect(widths(".bg-negative")).toEqual(["50%"]);
  });

  it("leaves a month with no income out of the share and asks for the income", async () => {
    const [june, july] = data.months;
    mockUse.mockReturnValue(
      query({
        data: {
          ...data,
          months: [june, { ...july!, expectedIncome: 0, free: -1000, committedPct: null }],
          totalExpectedIncome: 5000,
          committedWithIncome: 2500,
          averageCommittedPct: 50,
          monthsWithoutIncome: ["2026-07"],
        },
      }) as any,
    );
    const { user } = renderWithUser(<IncomeCommitmentCard from="2026-06" />);

    expect(screen.getByText("Committed in the 1 month with income planned")).toBeInTheDocument();
    expect(screen.getByText("R$2500 of R$5000 expected income")).toBeInTheDocument();
    expect(screen.getByText("no income planned")).toBeInTheDocument();
    expect(screen.getByText("No income planned for Jul 2026.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add recurring income" }));
    expect(useUiStore.getState().newTransaction).toMatchObject({
      open: true,
      type: TransactionType.RECEIVABLE,
      prefill: { recurring: true, date: "2026-07-01" },
    });
  });

  it("shows no share at all when no month has income", () => {
    mockUse.mockReturnValue(
      query({
        data: {
          ...data,
          months: data.months.map((m) => ({ ...m, expectedIncome: 0, committedPct: null })),
          totalExpectedIncome: 0,
          committedWithIncome: 0,
          averageCommittedPct: null,
          monthsWithoutIncome: ["2026-06", "2026-07"],
        },
      }) as any,
    );
    render(<IncomeCommitmentCard from="2026-06" />);

    expect(screen.queryByText(/^Committed/)).not.toBeInTheDocument();
    expect(screen.getAllByText("no income planned")).toHaveLength(2);
    expect(screen.getByText(/No income planned for Jun.+Jul 2026\./)).toBeInTheDocument();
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
