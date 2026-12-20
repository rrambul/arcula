import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { CategoryHistoryDialog } from "./category-history-dialog";
import { makeTransaction } from "@/test-utils";

vi.mock("../api/use-transactions", () => ({
  useTransactions: vi.fn(),
}));

import { useTransactions } from "../api/use-transactions";
const mockUseTransactions = vi.mocked(useTransactions);

function renderDialog() {
  return render(
    <CategoryHistoryDialog categoryId="cat-1" categoryName="Food" open onOpenChange={vi.fn()} />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockUseTransactions.mockReturnValue({ data: [], isLoading: false } as never);
});

describe("CategoryHistoryDialog", () => {
  it("queries the category across every month, with no month filter", () => {
    renderDialog();
    expect(mockUseTransactions).toHaveBeenCalledWith({ categoryId: "cat-1" });
    // A `month` key would scope the history to one month and defeat the point.
    expect(mockUseTransactions.mock.calls[0]![0]).not.toHaveProperty("month");
  });

  it("groups transactions by month with a subtotal per month and a grand total", () => {
    mockUseTransactions.mockReturnValue({
      data: [
        makeTransaction({ id: "t1", title: "Supermarket", amount: 320, date: "2026-07-28" }),
        makeTransaction({ id: "t2", title: "Restaurant", amount: 180, date: "2026-07-14" }),
        makeTransaction({ id: "t3", title: "Bakery", amount: 100, date: "2026-06-30" }),
      ],
      isLoading: false,
    } as never);
    renderDialog();

    const july = screen.getByText("July 2026").closest("div")!;
    expect(within(july).getByText("R$ 500,00")).toBeInTheDocument();

    const june = screen.getByText("June 2026").closest("div")!;
    expect(within(june).getByText("R$ 100,00")).toBeInTheDocument();

    expect(screen.getByText("R$ 600,00")).toBeInTheDocument();
    expect(screen.getByText("3 transactions")).toBeInTheDocument();
  });

  it("buckets a UTC-midnight first-of-month into that month, not the previous one", () => {
    // Stored as @db.Date at UTC midnight. Local getters in a UTC-3 timezone would
    // read this as 30 June and file it under the wrong month.
    mockUseTransactions.mockReturnValue({
      data: [makeTransaction({ id: "t1", amount: 50, date: "2026-07-01T00:00:00.000Z" })],
      isLoading: false,
    } as never);
    renderDialog();

    expect(screen.getByText("July 2026")).toBeInTheDocument();
    expect(screen.queryByText("June 2026")).not.toBeInTheDocument();
  });

  it("shows the category name in the title", () => {
    renderDialog();
    expect(screen.getByText(/Food — all months/)).toBeInTheDocument();
  });

  it("shows an empty state when the category has no transactions", () => {
    renderDialog();
    expect(screen.getByText(/no transactions in this category yet/i)).toBeInTheDocument();
  });

  it("shows a loading skeleton instead of an empty state while fetching", () => {
    mockUseTransactions.mockReturnValue({ data: undefined, isLoading: true } as never);
    renderDialog();
    expect(screen.queryByText(/no transactions in this category yet/i)).not.toBeInTheDocument();
  });

  it("warns when the result hit the server cap rather than showing a silent partial total", () => {
    mockUseTransactions.mockReturnValue({
      data: Array.from({ length: 500 }, (_, i) =>
        makeTransaction({ id: `t${i}`, amount: 1, date: "2026-07-10" }),
      ),
      isLoading: false,
    } as never);
    renderDialog();
    expect(screen.getByText(/showing the most recent 500 transactions/i)).toBeInTheDocument();
  });

  it("does not warn about the cap on a normal-sized result", () => {
    mockUseTransactions.mockReturnValue({
      data: [makeTransaction({ id: "t1", amount: 10, date: "2026-07-10" })],
      isLoading: false,
    } as never);
    renderDialog();
    expect(screen.queryByText(/showing the most recent/i)).not.toBeInTheDocument();
  });
});
