import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { router } from "expo-router";
import {
  makeInstallmentPurchase,
  renderWithProviders,
  useMutationStub,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useInstallmentPurchases: vi.fn(),
  useDeleteInstallmentPurchase: vi.fn(),
}));
import { useDeleteInstallmentPurchase, useInstallmentPurchases } from "@/api/use-finances";
import InstallmentsScreen from "../app/installments";

const mockPurchases = vi.mocked(useInstallmentPurchases);
const mockDelete = vi.mocked(useDeleteInstallmentPurchase);

beforeEach(() => {
  vi.clearAllMocks();
  mockDelete.mockReturnValue(useMutationStub() as never);
});

describe("InstallmentsScreen", () => {
  it("renders installment purchases with progress", () => {
    mockPurchases.mockReturnValue(
      useQueryStub([
        makeInstallmentPurchase({ title: "iPhone", numInstallments: 12, paidCount: 3 }),
        makeInstallmentPurchase({ title: "Sofa", numInstallments: 6, paidCount: 6 }),
      ]) as never,
    );
    renderWithProviders(<InstallmentsScreen />);
    expect(screen.getByText("Installments")).toBeTruthy();
    expect(screen.getByText("iPhone")).toBeTruthy();
    expect(screen.getByText("3/12 paid")).toBeTruthy();
    expect(screen.getByText("Sofa")).toBeTruthy();
    expect(screen.getByText("6/6 paid")).toBeTruthy();
  });

  it("renders the summary stats", () => {
    mockPurchases.mockReturnValue(
      useQueryStub([
        makeInstallmentPurchase({ title: "iPhone", numInstallments: 12, paidCount: 3 }),
        makeInstallmentPurchase({ title: "Sofa", numInstallments: 6, paidCount: 6 }),
      ]) as never,
    );
    renderWithProviders(<InstallmentsScreen />);
    // "Active" appears as both a stat label and a filter segment.
    expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
    expect(screen.getByText("Remaining")).toBeTruthy();
    // The tile is one parcela of every active purchase — a per-month total, not an average.
    expect(screen.getByText("Per month")).toBeTruthy();
    expect(screen.queryByText("Monthly avg")).toBeNull();
    // Only the iPhone is active (3 < 12); Sofa is complete (6 >= 6).
    expect(screen.getByText("1")).toBeTruthy();
  });

  it("filters by status when a segment is pressed", () => {
    mockPurchases.mockReturnValue(
      useQueryStub([
        makeInstallmentPurchase({ title: "iPhone", numInstallments: 12, paidCount: 3 }),
        makeInstallmentPurchase({ title: "Sofa", numInstallments: 6, paidCount: 6 }),
      ]) as never,
    );
    renderWithProviders(<InstallmentsScreen />);

    // Active filter: only the in-progress iPhone shows. "Active" appears as both
    // a stat label and a filter segment; the segment is the last occurrence.
    const activeLabels = screen.getAllByText("Active");
    fireEvent.click(activeLabels[activeLabels.length - 1]!);
    expect(screen.getByText("iPhone")).toBeTruthy();
    expect(screen.queryByText("Sofa")).toBeNull();

    // Completed filter: only the finished Sofa shows.
    fireEvent.click(screen.getByText("Completed"));
    expect(screen.getByText("Sofa")).toBeTruthy();
    expect(screen.queryByText("iPhone")).toBeNull();
  });

  it("navigates to the installment detail when a card is tapped", () => {
    mockPurchases.mockReturnValue(
      useQueryStub([
        makeInstallmentPurchase({
          id: "inst-1",
          title: "iPhone",
          numInstallments: 12,
          paidCount: 3,
        }),
      ]) as never,
    );
    renderWithProviders(<InstallmentsScreen />);

    fireEvent.click(screen.getByLabelText("Open iPhone"));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/installment-detail",
      params: { id: "inst-1" },
    });
  });

  it("shows the empty state", () => {
    mockPurchases.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<InstallmentsScreen />);
    expect(screen.getByText(/No installment purchases yet/)).toBeTruthy();
  });

  it("shows the loading state", () => {
    mockPurchases.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<InstallmentsScreen />);
    expect(screen.queryByText(/No installment purchases yet/)).toBeNull();
  });

  it("shows the error state", () => {
    mockPurchases.mockReturnValue(useQueryErrorStub("fail") as never);
    renderWithProviders(<InstallmentsScreen />);
    expect(screen.getByText(/Couldn't load installments/)).toBeTruthy();
  });
});
