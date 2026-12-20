import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import {
  makeFund,
  renderWithProviders,
  useMutationStub,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({ useFunds: vi.fn(), useUpdateFund: vi.fn() }));
import { useFunds, useUpdateFund } from "@/api/use-finances";
import { router } from "expo-router";
import FundsScreen from "../app/(app)/funds";

const mockFunds = vi.mocked(useFunds);
const mockUpdateFund = vi.mocked(useUpdateFund);

beforeEach(() => {
  vi.clearAllMocks();
  mockUpdateFund.mockReturnValue(useMutationStub() as never);
});

describe("FundsScreen", () => {
  it("renders fund cards with an add-contribution action", () => {
    mockFunds.mockReturnValue(
      useQueryStub([makeFund({ name: "Emergency", amount: 500 })]) as never,
    );
    renderWithProviders(<FundsScreen />);
    expect(screen.getByText("Emergency")).toBeTruthy();
    expect(screen.getByText("Add contribution")).toBeTruthy();
    expect(screen.getByText("View contributions")).toBeTruthy();
  });

  it("shows the empty state", () => {
    mockFunds.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<FundsScreen />);
    expect(screen.getByText(/No goals yet/)).toBeTruthy();
  });

  it("shows the loading state", () => {
    mockFunds.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<FundsScreen />);
    expect(screen.queryByText(/No goals yet/)).toBeNull();
  });

  it("shows the error state", () => {
    mockFunds.mockReturnValue(useQueryErrorStub("fail") as never);
    renderWithProviders(<FundsScreen />);
    expect(screen.getByText(/Couldn't load your goals/)).toBeTruthy();
  });

  it("shows goal progress for a fund with a target", () => {
    mockFunds.mockReturnValue(
      useQueryStub([
        makeFund({ name: "Vacation", description: "Trip", amount: 5000, targetAmount: 10000 }),
      ]) as never,
    );
    renderWithProviders(<FundsScreen />);
    expect(screen.getByText("Trip")).toBeTruthy();
    expect(screen.getByText("Goal progress")).toBeTruthy();
  });

  it("navigates to fund-contributions when View contributions is pressed", () => {
    const fund = makeFund({ id: "fund-9", name: "Emergency", amount: 500 });
    mockFunds.mockReturnValue(useQueryStub([fund]) as never);
    renderWithProviders(<FundsScreen />);
    fireEvent.click(screen.getByText("View contributions"));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/fund-contributions",
      params: { fundId: "fund-9", fundName: "Emergency" },
    });
  });

  it("shows a Planned badge and toggles planned state", () => {
    const fund = makeFund({ id: "fund-3", name: "Trip", amount: 100, isPlanned: true });
    const update = useMutationStub();
    mockUpdateFund.mockReturnValue(update as never);
    mockFunds.mockReturnValue(useQueryStub([fund]) as never);
    renderWithProviders(<FundsScreen />);
    expect(screen.getByText("Planned")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Mark goal as active"));
    expect(update.mutate).toHaveBeenCalledWith(
      { id: "fund-3", input: { isPlanned: false } },
      expect.anything(),
    );
  });
});
