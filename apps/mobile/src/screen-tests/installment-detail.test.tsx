import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import {
  makeInstallmentPurchase,
  renderWithProviders,
  useMutationStub,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: () => ({ id: "ip-1" }),
}));
vi.mock("@/api/use-finances", () => ({
  useInstallmentPurchases: vi.fn(),
  useUpdateTransaction: vi.fn(),
  useConfirmInstallmentPurchase: vi.fn(),
  useBulkDeleteInstallmentTransactions: vi.fn(),
}));
import {
  useBulkDeleteInstallmentTransactions,
  useConfirmInstallmentPurchase,
  useInstallmentPurchases,
  useUpdateTransaction,
} from "@/api/use-finances";
import InstallmentDetailScreen from "../app/installment-detail";

const mockPurchases = vi.mocked(useInstallmentPurchases);
const mockUpdateTransaction = vi.mocked(useUpdateTransaction);
const mockConfirm = vi.mocked(useConfirmInstallmentPurchase);
const mockBulkDelete = vi.mocked(useBulkDeleteInstallmentTransactions);

const purchase = makeInstallmentPurchase({
  id: "ip-1",
  title: "iPhone",
  numInstallments: 12,
  paidCount: 1,
  totalAmount: 6000,
  transactions: [
    {
      id: "tx-1",
      installmentNumber: 1,
      amount: 500,
      date: "2026-01-15",
      status: "PAID",
      title: "iPhone 1/12",
    },
    {
      id: "tx-2",
      installmentNumber: 2,
      amount: 500,
      date: "2026-02-15",
      status: "PLANNED",
      title: "iPhone 2/12",
    },
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  mockUpdateTransaction.mockReturnValue(useMutationStub() as never);
  mockConfirm.mockReturnValue(useMutationStub() as never);
  mockBulkDelete.mockReturnValue(useMutationStub() as never);
});

describe("InstallmentDetailScreen", () => {
  it("renders the purchase title, progress, and a transaction row", () => {
    mockPurchases.mockReturnValue(useQueryStub([purchase]) as never);
    renderWithProviders(<InstallmentDetailScreen />);
    expect(screen.getByText("iPhone")).toBeTruthy();
    expect(screen.getByText("1/12 paid")).toBeTruthy();
    expect(screen.getByText("1/12")).toBeTruthy();
    expect(screen.getByText("PAID")).toBeTruthy();
    expect(screen.getByText("2/12")).toBeTruthy();
  });

  it("shows a spinner while purchases load", () => {
    mockPurchases.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<InstallmentDetailScreen />);
    expect(screen.getByText("Installment")).toBeTruthy();
    expect(screen.queryByText("Not found")).toBeNull();
  });

  it("shows a not-found message when the purchase is missing", () => {
    mockPurchases.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<InstallmentDetailScreen />);
    expect(screen.getByText("Not found")).toBeTruthy();
    expect(screen.queryByText("iPhone")).toBeNull();
  });

  it("marks a pending installment as paid", () => {
    const stub = useMutationStub();
    mockUpdateTransaction.mockReturnValue(stub as never);
    mockPurchases.mockReturnValue(useQueryStub([purchase]) as never);
    renderWithProviders(<InstallmentDetailScreen />);
    fireEvent.click(screen.getByLabelText("Mark paid"));
    expect(stub.mutate).toHaveBeenCalledWith(
      { id: "tx-2", input: { status: "PAID" } },
      expect.anything(),
    );
  });

  it("reverts a paid installment to planned", () => {
    const stub = useMutationStub();
    mockUpdateTransaction.mockReturnValue(stub as never);
    mockPurchases.mockReturnValue(useQueryStub([purchase]) as never);
    renderWithProviders(<InstallmentDetailScreen />);
    fireEvent.click(screen.getByLabelText("Mark unpaid"));
    expect(stub.mutate).toHaveBeenCalledWith(
      { id: "tx-1", input: { status: "PLANNED" } },
      expect.anything(),
    );
  });

  it("shows an empty timeline for a purchase without installments", () => {
    const empty = makeInstallmentPurchase({
      id: "ip-1",
      numInstallments: 0,
      paidCount: 0,
      transactions: [],
    });
    mockPurchases.mockReturnValue(useQueryStub([empty]) as never);
    renderWithProviders(<InstallmentDetailScreen />);
    expect(screen.getByText("No installments yet.")).toBeTruthy();
    expect(screen.getByText("0/0 paid")).toBeTruthy();
  });

  it("renders an overdue badge and a dash for a missing installment number", () => {
    const overdue = makeInstallmentPurchase({
      id: "ip-1",
      numInstallments: 3,
      paidCount: 0,
      transactions: [
        {
          id: "tx-9",
          installmentNumber: null,
          amount: 100,
          date: "2026-01-15",
          status: "OVERDUE",
          title: "Late 1/3",
        },
      ],
    });
    mockPurchases.mockReturnValue(useQueryStub([overdue]) as never);
    renderWithProviders(<InstallmentDetailScreen />);
    expect(screen.getByText("OVERDUE")).toBeTruthy();
    expect(screen.getByText("—/3")).toBeTruthy();
  });

  it("disables the mark-paid button while the update is pending", () => {
    const stub = { ...useMutationStub(), isPending: true };
    mockUpdateTransaction.mockReturnValue(stub as never);
    mockPurchases.mockReturnValue(useQueryStub([purchase]) as never);
    renderWithProviders(<InstallmentDetailScreen />);
    const button = screen.getByLabelText("Mark paid");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(button);
    expect(stub.mutate).not.toHaveBeenCalled();
  });

  it("shows the undo icon for paid rows and the checkmark icon for unpaid rows", () => {
    mockPurchases.mockReturnValue(useQueryStub([purchase]) as never);
    renderWithProviders(<InstallmentDetailScreen />);
    const undoIcon = screen.getByTestId("icon-arrow-undo-outline");
    const checkIcon = screen.getByTestId("icon-checkmark-circle-outline");
    expect(undoIcon).toBeTruthy();
    expect(checkIcon).toBeTruthy();
    // Paid rows render the muted color, unpaid rows the income color.
    const undoColor = undoIcon.getAttribute("data-icon-color");
    const checkColor = checkIcon.getAttribute("data-icon-color");
    expect(undoColor).toBeTruthy();
    expect(checkColor).toBeTruthy();
    expect(undoColor).not.toBe(checkColor);
  });

  it("offers to confirm a purchase the user hasn't made yet", () => {
    const confirm = useMutationStub();
    mockConfirm.mockReturnValue(confirm as never);
    mockPurchases.mockReturnValue(
      useQueryStub([makeInstallmentPurchase({ ...purchase, isPlanned: true })]) as never,
    );
    renderWithProviders(<InstallmentDetailScreen />);

    expect(screen.getByText("Not bought yet")).toBeTruthy();
    fireEvent.click(screen.getByText("Confirm purchase"));

    expect(confirm.mutate).toHaveBeenCalledWith(purchase.id, expect.anything());
  });

  it("does not offer to pay a parcela before the purchase is confirmed", () => {
    mockPurchases.mockReturnValue(
      useQueryStub([makeInstallmentPurchase({ ...purchase, isPlanned: true })]) as never,
    );
    renderWithProviders(<InstallmentDetailScreen />);

    expect(screen.queryByLabelText("Mark paid")).toBeNull();
    expect(screen.queryByLabelText("Mark unpaid")).toBeNull();
  });

  it("hides the confirm action once the purchase is real", () => {
    mockPurchases.mockReturnValue(useQueryStub([purchase]) as never);
    renderWithProviders(<InstallmentDetailScreen />);

    expect(screen.queryByText("Confirm purchase")).toBeNull();
  });

  it("drops the unpaid installments in one go", () => {
    const bulk = useMutationStub();
    mockBulkDelete.mockReturnValue(bulk as never);
    mockPurchases.mockReturnValue(useQueryStub([purchase]) as never);
    renderWithProviders(<InstallmentDetailScreen />);

    const unpaid = purchase.transactions.filter((tx) => tx.status !== "PAID");
    fireEvent.click(screen.getByText(`Delete the ${unpaid.length} unpaid installments`));

    expect(bulk.mutate).toHaveBeenCalledWith(
      {
        id: purchase.id,
        ids: unpaid.map((tx) => tx.id),
      },
      expect.anything(),
    );
  });
});
