import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { Alert } from "react-native";
import {
  makeFund,
  makeFundContribution,
  renderWithProviders,
  useMutationStub,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: () => ({ fundId: "f1", fundName: "Trip" }),
}));
vi.mock("@/api/use-finances", () => ({
  useFunds: vi.fn(),
  useUpdateFund: vi.fn(),
  useDeleteFund: vi.fn(),
  useBatchUpdateFundContributions: vi.fn(),
}));
import {
  useBatchUpdateFundContributions,
  useDeleteFund,
  useFunds,
  useUpdateFund,
} from "@/api/use-finances";
import FundContributionsScreen from "../app/fund-contributions";

const mockFunds = vi.mocked(useFunds);
const mockUpdateFund = vi.mocked(useUpdateFund);
const mockDeleteFund = vi.mocked(useDeleteFund);
const mockBatchUpdate = vi.mocked(useBatchUpdateFundContributions);

const update = useMutationStub();
const remove = useMutationStub();
const batch = useMutationStub();

const fund = makeFund({
  id: "f1",
  name: "Trip",
  contributions: [
    makeFundContribution({
      id: "c1",
      parentId: "f1",
      description: "Monthly deposit",
      amount: 200,
      isPlanned: false,
    }),
    makeFundContribution({
      id: "c2",
      parentId: "f1",
      description: "Bonus",
      amount: 500,
      isPlanned: true,
    }),
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  mockFunds.mockReturnValue(useQueryStub([fund]) as never);
  mockUpdateFund.mockReturnValue(update as never);
  mockDeleteFund.mockReturnValue(remove as never);
  mockBatchUpdate.mockReturnValue(batch as never);
});

describe("FundContributionsScreen", () => {
  it("renders a row per contribution with amount, date, and planned badge", () => {
    renderWithProviders(<FundContributionsScreen />);
    expect(screen.getByText("Monthly deposit")).toBeTruthy();
    expect(screen.getByText("Bonus")).toBeTruthy();
    expect(screen.getByText("Planned")).toBeTruthy();
  });

  it("toggles a contribution's planned state via useUpdateFund", () => {
    renderWithProviders(<FundContributionsScreen />);
    fireEvent.click(screen.getByLabelText("Mark contribution as planned"));
    expect(update.mutate).toHaveBeenCalledWith(
      { id: "c1", input: { isPlanned: true } },
      expect.anything(),
    );
  });

  it("deletes a contribution via useDeleteFund after the destructive confirm", () => {
    vi.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
      (buttons ?? []).find((b) => b.style === "destructive")?.onPress?.();
    });
    renderWithProviders(<FundContributionsScreen />);
    fireEvent.click(screen.getAllByLabelText("Delete contribution")[0]!);
    expect(remove.mutate).toHaveBeenCalledWith("c1", expect.anything());
    expect(remove.mutateAsync).not.toHaveBeenCalled();
  });

  it("shows an empty state when the fund has no contributions", () => {
    mockFunds.mockReturnValue(
      useQueryStub([makeFund({ id: "f1", name: "Trip", contributions: [] })]) as never,
    );
    renderWithProviders(<FundContributionsScreen />);
    expect(screen.getByText("No contributions yet.")).toBeTruthy();
  });

  it("shows a loading spinner while funds are loading", () => {
    mockFunds.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<FundContributionsScreen />);
    expect(screen.queryByText("No contributions yet.")).toBeNull();
  });

  it("tapping 'Edit amounts' shows editable inputs seeded from each amount", () => {
    renderWithProviders(<FundContributionsScreen />);
    expect(screen.queryByDisplayValue("200")).toBeNull();
    fireEvent.click(screen.getByText("Edit amounts"));
    expect(screen.getByDisplayValue("200")).toBeTruthy();
    expect(screen.getByDisplayValue("500")).toBeTruthy();
  });

  it("saves only the changed row via the batch mutation", async () => {
    renderWithProviders(<FundContributionsScreen />);
    fireEvent.click(screen.getByText("Edit amounts"));
    fireEvent.change(screen.getByDisplayValue("200"), { target: { value: "350" } });
    fireEvent.click(screen.getByText("Save changes (1)"));
    expect(batch.mutate).toHaveBeenCalledWith([{ id: "c1", amount: 350 }], expect.anything());
  });

  it("saves an edited pt-BR amount with thousands dots", () => {
    renderWithProviders(<FundContributionsScreen />);
    fireEvent.click(screen.getByText("Edit amounts"));
    fireEvent.change(screen.getByDisplayValue("200"), { target: { value: "1.500" } });
    fireEvent.click(screen.getByText("Save changes (1)"));
    expect(batch.mutate).toHaveBeenCalledWith([{ id: "c1", amount: 1500 }], expect.anything());
  });

  it("keeps the edits open and alerts when the save fails", () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => {});
    batch.mutate.mockImplementationOnce(
      (_vars: unknown, options?: { onError?: (e: unknown) => void }) => {
        options?.onError?.(new Error("Network request failed"));
      },
    );
    renderWithProviders(<FundContributionsScreen />);
    fireEvent.click(screen.getByText("Edit amounts"));
    fireEvent.change(screen.getByDisplayValue("200"), { target: { value: "350" } });
    fireEvent.click(screen.getByText("Save changes (1)"));
    expect(alert).toHaveBeenCalledWith("Something went wrong", "Network request failed");
    expect(screen.getByDisplayValue("350")).toBeTruthy();
    expect(batch.mutateAsync).not.toHaveBeenCalled();
  });
});
