import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { MovementType } from "@arcula/shared-types";
import { renderWithProviders } from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: vi.fn(() => ({ investmentId: "i1", investmentName: "Selic" })),
}));
vi.mock("@/api/use-finances", () => ({ useAddMovement: vi.fn() }));
import { useLocalSearchParams } from "expo-router";
import { useAddMovement } from "@/api/use-finances";
import InvestmentContributionScreen from "../app/investment-contribution";

const add = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({ investmentId: "i1", investmentName: "Selic" });
  vi.mocked(useAddMovement).mockReturnValue(add as never);
});

describe("InvestmentContributionScreen", () => {
  it("renders the movement form for the named investment", () => {
    renderWithProviders(<InvestmentContributionScreen />);
    expect(screen.getByText("Add to Selic")).toBeTruthy();
    expect(screen.getByText("Add contribution")).toBeTruthy();
  });

  it("renders the movement-type selector", () => {
    renderWithProviders(<InvestmentContributionScreen />);
    expect(screen.getByText("Aporte")).toBeTruthy();
    expect(screen.getByText("Resgate")).toBeTruthy();
    expect(screen.getByText("Provento")).toBeTruthy();
  });

  it("saves an Aporte movement via useAddMovement", () => {
    renderWithProviders(<InvestmentContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "250" } });
    fireEvent.click(screen.getByText("Add contribution"));
    expect(add.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        investmentId: "i1",
        input: expect.objectContaining({ type: MovementType.APORTE, amount: 250 }),
      }),
    );
  });

  it("saves a planned Resgate movement with notes", () => {
    renderWithProviders(<InvestmentContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "300" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Monthly buy"), {
      target: { value: "Partial sale" },
    });
    fireEvent.click(screen.getByText("Resgate"));
    fireEvent.click(screen.getByText("Planned"));
    fireEvent.click(screen.getByText("Add contribution"));
    expect(add.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          type: MovementType.RESGATE,
          amount: 300,
          notes: "Partial sale",
          isPlanned: true,
        }),
      }),
    );
  });

  it("shows an error message when saving fails", async () => {
    vi.mocked(useAddMovement).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("save boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<InvestmentContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "250" } });
    fireEvent.click(screen.getByText("Add contribution"));
    await waitFor(() => expect(screen.getByText("save boom")).toBeTruthy());
  });

  it("uses a generic title when the investment has no name", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ investmentId: "i1" });
    renderWithProviders(<InvestmentContributionScreen />);
    // Both the header title and the submit button read "Add contribution".
    expect(screen.getAllByText("Add contribution").length).toBeGreaterThan(1);
    expect(screen.queryByText(/Add to/)).toBeNull();
  });

  it("redirects away when there is no investment id", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({});
    renderWithProviders(<InvestmentContributionScreen />);
    expect(screen.queryByText("Add contribution")).toBeNull();
  });

  it("shows a translated error and does not save when the date is not a real date", () => {
    renderWithProviders(<InvestmentContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "250" } });
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2026-13-45" },
    });
    fireEvent.click(screen.getByText("Add contribution"));
    expect(screen.getByText("Enter a valid date (YYYY-MM-DD).")).toBeTruthy();
    expect(screen.queryByText("Invalid time value")).toBeNull();
    expect(add.mutateAsync).not.toHaveBeenCalled();
  });

  it("saves a pt-BR amount with thousands dots", () => {
    renderWithProviders(<InvestmentContributionScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1.234,56" } });
    fireEvent.click(screen.getByText("Add contribution"));
    expect(add.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ input: expect.objectContaining({ amount: 1234.56 }) }),
    );
  });
});
