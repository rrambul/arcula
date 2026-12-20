import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: vi.fn(() => ({ fundId: "f1", fundName: "Trip" })),
}));
vi.mock("@/api/use-finances", () => ({ useAddFundContribution: vi.fn() }));
import { useLocalSearchParams } from "expo-router";
import { useAddFundContribution } from "@/api/use-finances";
import FundContributionScreen from "../app/fund-contribution";

const add = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({ fundId: "f1", fundName: "Trip" });
  vi.mocked(useAddFundContribution).mockReturnValue(add as never);
});

describe("FundContributionScreen", () => {
  it("renders the contribution form for the named fund", () => {
    renderWithProviders(<FundContributionScreen />);
    expect(screen.getByText("Add to Trip")).toBeTruthy();
    expect(screen.getByText("Add contribution")).toBeTruthy();
  });

  it("renders a date field defaulting to today", () => {
    renderWithProviders(<FundContributionScreen />);
    expect(screen.getByText("Date")).toBeTruthy();
    const today = new Date().toISOString().slice(0, 10);
    expect(screen.getByDisplayValue(today)).toBeTruthy();
  });

  it("submits a contribution to the fund", () => {
    renderWithProviders(<FundContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "50" } });
    fireEvent.click(screen.getByText("Add contribution"));
    expect(add.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ fundId: "f1", input: expect.objectContaining({ amount: 50 }) }),
    );
  });

  it("includes the chosen date in the contribution payload", () => {
    renderWithProviders(<FundContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "50" } });
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2026-03-15" },
    });
    fireEvent.click(screen.getByText("Add contribution"));
    expect(add.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        fundId: "f1",
        input: expect.objectContaining({ amount: 50, date: "2026-03-15T00:00:00.000Z" }),
      }),
    );
  });

  it("saves a planned contribution with a note", () => {
    renderWithProviders(<FundContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "50" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Monthly deposit"), {
      target: { value: "Bonus" },
    });
    fireEvent.click(screen.getByText("Planned"));
    fireEvent.click(screen.getByText("Add contribution"));
    expect(add.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({ amount: 50, description: "Bonus", isPlanned: true }),
      }),
    );
  });

  it("shows an error message when saving fails", async () => {
    vi.mocked(useAddFundContribution).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("save boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<FundContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "50" } });
    fireEvent.click(screen.getByText("Add contribution"));
    await waitFor(() => expect(screen.getByText("save boom")).toBeTruthy());
  });

  it("uses a generic title when the fund has no name", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ fundId: "f1" });
    renderWithProviders(<FundContributionScreen />);
    // Both the header title and the submit button read "Add contribution".
    expect(screen.getAllByText("Add contribution").length).toBeGreaterThan(1);
    expect(screen.queryByText(/Add to/)).toBeNull();
  });

  it("redirects away when there is no fund id", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({});
    renderWithProviders(<FundContributionScreen />);
    expect(screen.queryByText("Add contribution")).toBeNull();
  });

  it("shows a translated error and does not save when the date is not a real date", () => {
    renderWithProviders(<FundContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "50" } });
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2026-13-45" },
    });
    fireEvent.click(screen.getByText("Add contribution"));
    expect(screen.getByText("Enter a valid date (YYYY-MM-DD).")).toBeTruthy();
    expect(screen.queryByText("Invalid time value")).toBeNull();
    expect(add.mutateAsync).not.toHaveBeenCalled();
  });

  it("saves a pt-BR amount with thousands dots", () => {
    renderWithProviders(<FundContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1.500" } });
    fireEvent.click(screen.getByText("Add contribution"));
    expect(add.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ input: expect.objectContaining({ amount: 1500 }) }),
    );
  });
});
