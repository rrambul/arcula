import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { Alert } from "react-native";
import { MovementType } from "@arcula/shared-types";
import {
  makeInvestment,
  makeInvestmentMovement,
  renderWithProviders,
  useMutationStub,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: () => ({ investmentId: "inv-1", investmentName: "Tesouro" }),
}));
vi.mock("@/api/use-finances", () => ({
  useInvestments: vi.fn(),
  useDeleteMovement: vi.fn(),
  useBatchUpdateMovements: vi.fn(),
}));
import { useBatchUpdateMovements, useDeleteMovement, useInvestments } from "@/api/use-finances";
import InvestmentMovementsScreen from "../app/investment-movements";

const mockInvestments = vi.mocked(useInvestments);
const mockDeleteMovement = vi.mocked(useDeleteMovement);
const mockBatchUpdate = vi.mocked(useBatchUpdateMovements);

const remove = useMutationStub();
const batchUpdate = useMutationStub();

const investment = makeInvestment({
  id: "inv-1",
  name: "Tesouro",
  movements: [
    makeInvestmentMovement({
      id: "m1",
      investmentId: "inv-1",
      type: MovementType.APORTE,
      amount: 500,
      isPlanned: false,
    }),
    makeInvestmentMovement({
      id: "m2",
      investmentId: "inv-1",
      type: MovementType.RESGATE,
      amount: 200,
      isPlanned: true,
    }),
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  mockInvestments.mockReturnValue(useQueryStub([investment]) as never);
  mockDeleteMovement.mockReturnValue(remove as never);
  mockBatchUpdate.mockReturnValue(batchUpdate as never);
});

describe("InvestmentMovementsScreen", () => {
  it("renders a row per movement with type badge and planned badge", () => {
    renderWithProviders(<InvestmentMovementsScreen />);
    expect(screen.getByText("Aporte")).toBeTruthy();
    expect(screen.getByText("Resgate")).toBeTruthy();
    expect(screen.getByText("Planned")).toBeTruthy();
  });

  it("deletes a movement via useDeleteMovement after the destructive confirm", () => {
    vi.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
      (buttons ?? []).find((b) => b.style === "destructive")?.onPress?.();
    });
    renderWithProviders(<InvestmentMovementsScreen />);
    fireEvent.click(screen.getAllByLabelText("Delete movement")[0]!);
    expect(remove.mutate).toHaveBeenCalledWith(
      { investmentId: "inv-1", movementId: "m1" },
      expect.anything(),
    );
    expect(remove.mutateAsync).not.toHaveBeenCalled();
  });

  it("shows an empty state when the investment has no movements", () => {
    mockInvestments.mockReturnValue(
      useQueryStub([makeInvestment({ id: "inv-1", name: "Tesouro", movements: [] })]) as never,
    );
    renderWithProviders(<InvestmentMovementsScreen />);
    expect(screen.getByText("No movements yet.")).toBeTruthy();
  });

  it("shows a loading spinner while investments are loading", () => {
    mockInvestments.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<InvestmentMovementsScreen />);
    expect(screen.queryByText("No movements yet.")).toBeNull();
  });

  it("enters edit mode and seeds an input per movement amount", () => {
    renderWithProviders(<InvestmentMovementsScreen />);
    expect(screen.queryByDisplayValue("500")).toBeNull();
    fireEvent.click(screen.getByText("Edit amounts"));
    expect(screen.getByDisplayValue("500")).toBeTruthy();
    expect(screen.getByDisplayValue("200")).toBeTruthy();
    // Save starts disabled with no changes.
    expect(screen.getByText("Save changes (0)")).toBeTruthy();
  });

  it("batch-saves only the changed amount via useBatchUpdateMovements", () => {
    renderWithProviders(<InvestmentMovementsScreen />);
    fireEvent.click(screen.getByText("Edit amounts"));
    fireEvent.change(screen.getByDisplayValue("500"), { target: { value: "750" } });
    expect(screen.getByText("Save changes (1)")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes (1)"));
    expect(batchUpdate.mutate).toHaveBeenCalledWith(
      {
        investmentId: "inv-1",
        items: [{ movementId: "m1", amount: 750 }],
      },
      expect.anything(),
    );
  });

  it("saves an edited pt-BR amount with thousands dots", () => {
    renderWithProviders(<InvestmentMovementsScreen />);
    fireEvent.click(screen.getByText("Edit amounts"));
    fireEvent.change(screen.getByDisplayValue("500"), { target: { value: "1.234,56" } });
    fireEvent.click(screen.getByText("Save changes (1)"));
    expect(batchUpdate.mutate).toHaveBeenCalledWith(
      {
        investmentId: "inv-1",
        items: [{ movementId: "m1", amount: 1234.56 }],
      },
      expect.anything(),
    );
  });
});
