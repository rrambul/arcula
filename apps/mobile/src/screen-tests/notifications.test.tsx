import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import {
  makeTransaction,
  renderWithProviders,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useTransactions: vi.fn(),
  useMonthlySummary: vi.fn(),
  useFunds: vi.fn(),
  useCreditCards: vi.fn(),
}));
import { useCreditCards, useFunds, useMonthlySummary, useTransactions } from "@/api/use-finances";
import NotificationsScreen from "../app/notifications";

const mockTransactions = vi.mocked(useTransactions);
const mockSummary = vi.mocked(useMonthlySummary);
const mockFunds = vi.mocked(useFunds);
const mockCards = vi.mocked(useCreditCards);

/** An overdue planned expense in the past — always yields a bill reminder. */
const overdueBill = makeTransaction({
  title: "Rent",
  amount: 1200,
  type: TransactionType.EXPENSE,
  status: TransactionStatus.OVERDUE,
  date: new Date("2026-01-05"),
});

beforeEach(() => {
  vi.clearAllMocks();
  mockTransactions.mockReturnValue(useQueryStub([overdueBill]) as never);
  mockSummary.mockReturnValue(useQueryStub(undefined) as never);
  mockFunds.mockReturnValue(useQueryStub([]) as never);
  mockCards.mockReturnValue(useQueryStub([]) as never);
});

describe("NotificationsScreen", () => {
  it("renders the header and a reminder naming the bill", () => {
    renderWithProviders(<NotificationsScreen />);
    expect(screen.getByText("Notifications")).toBeTruthy();
    expect(screen.getByText(/Rent is overdue/)).toBeTruthy();
  });

  it("shows the loading state via the refresh control without crashing", () => {
    mockTransactions.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<NotificationsScreen />);
    // No data yet -> caught-up empty state.
    expect(screen.getByText(/You're all caught up\./)).toBeTruthy();
  });

  it("dismissing a reminder hides it", () => {
    renderWithProviders(<NotificationsScreen />);
    expect(screen.getByText(/Rent is overdue/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Dismiss Rent is overdue"));
    expect(screen.queryByText(/Rent is overdue/)).toBeNull();
    expect(screen.getByText(/You're all caught up\./)).toBeTruthy();
  });

  it("dismiss all clears every reminder", () => {
    const secondBill = makeTransaction({
      title: "Internet",
      amount: 99,
      type: TransactionType.EXPENSE,
      status: TransactionStatus.OVERDUE,
      date: new Date("2026-01-08"),
    });
    mockTransactions.mockReturnValue(useQueryStub([overdueBill, secondBill]) as never);
    renderWithProviders(<NotificationsScreen />);
    expect(screen.getByText(/Rent/)).toBeTruthy();
    expect(screen.getByText(/Internet/)).toBeTruthy();
    fireEvent.click(screen.getByText("Dismiss all"));
    expect(screen.queryByText(/Rent/)).toBeNull();
    expect(screen.queryByText(/Internet/)).toBeNull();
    expect(screen.getByText(/You're all caught up\./)).toBeTruthy();
  });

  it("shows the empty state when there is no data", () => {
    mockTransactions.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<NotificationsScreen />);
    expect(screen.getByText(/You're all caught up\./)).toBeTruthy();
    expect(screen.queryByText("Dismiss all")).toBeNull();
  });
});
