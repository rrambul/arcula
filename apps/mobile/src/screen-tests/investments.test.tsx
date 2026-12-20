import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { router } from "expo-router";
import { formatCurrency } from "@arcula/shared-utils";
import {
  makeInvestment,
  renderWithProviders,
  useMutationStub,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useInvestments: vi.fn(),
  useInvestmentSummary: vi.fn(),
  useUpdateInvestment: vi.fn(),
}));
import { useInvestmentSummary, useInvestments, useUpdateInvestment } from "@/api/use-finances";
import InvestmentsScreen from "../app/(app)/investments";

const mockInvestments = vi.mocked(useInvestments);
const mockSummary = vi.mocked(useInvestmentSummary);
const mockUpdateInvestment = vi.mocked(useUpdateInvestment);

beforeEach(() => {
  vi.clearAllMocks();
  mockSummary.mockReturnValue(
    useQueryStub({
      month: "2026-06",
      totalActive: 1000,
      totalPlanned: 0,
      projectedTotal: 1000,
      activeCount: 1,
      activeCdiYield: {
        annualRate: 1,
        invested: 1000,
        projectedTotal12m: 1100,
        projectedYield12m: 100,
      },
    }) as never,
  );
  mockUpdateInvestment.mockReturnValue(useMutationStub() as never);
});

describe("InvestmentsScreen", () => {
  it("renders the CDI projection hero and active investments", () => {
    mockInvestments.mockReturnValue(useQueryStub([makeInvestment({ name: "Selic" })]) as never);
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText("Active invested")).toBeTruthy();
    expect(screen.getByText("CDI-linked in 12m")).toBeTruthy();
    expect(screen.getByText("Selic")).toBeTruthy();
  });

  it("says no position follows CDI instead of a zero projection", () => {
    mockSummary.mockReturnValue(
      useQueryStub({
        month: "2026-06",
        totalActive: 1000,
        totalPlanned: 0,
        projectedTotal: 1000,
        activeCount: 1,
        activeCdiYield: { annualRate: 1, invested: 0, projectedTotal12m: 0, projectedYield12m: 0 },
      }) as never,
    );
    mockInvestments.mockReturnValue(useQueryStub([makeInvestment({ name: "PETR4" })]) as never);
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText("No position follows CDI")).toBeTruthy();
    expect(screen.queryByText("CDI-linked in 12m")).toBeNull();
  });

  it("shows the projected total with planned money by month end in the hero", () => {
    mockSummary.mockReturnValue(
      useQueryStub({
        month: "2026-03",
        totalActive: 1000,
        totalPlanned: 500,
        projectedTotal: 1500,
        activeCount: 1,
        activeCdiYield: {
          annualRate: 1,
          invested: 1000,
          projectedTotal12m: 1100,
          projectedYield12m: 100,
        },
      }) as never,
    );
    mockInvestments.mockReturnValue(useQueryStub([makeInvestment({ name: "Selic" })]) as never);
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText("With planned, by month end")).toBeTruthy();
    const footer = screen.getByText("With planned, by month end").parentElement;
    expect(footer?.textContent).toContain(formatCurrency(1500));
  });

  it("shows the empty state when there are no active investments", () => {
    mockInvestments.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText(/No active investments yet/)).toBeTruthy();
  });

  it("shows the loading state", () => {
    mockInvestments.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.queryByText(/No active investments yet/)).toBeNull();
  });

  it("shows the error state", () => {
    mockInvestments.mockReturnValue(useQueryErrorStub("fail") as never);
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText(/Couldn't load your investments/)).toBeTruthy();
  });

  it("switches the filter to Planned to reveal planned investments", () => {
    mockInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({ name: "Active CDB", isPlanned: false }),
        makeInvestment({ name: "Future LCI", isPlanned: true }),
      ]) as never,
    );
    renderWithProviders(<InvestmentsScreen />);

    // Default filter is Active: planned one is hidden.
    expect(screen.getByText("Active CDB")).toBeTruthy();
    expect(screen.queryByText("Future LCI")).toBeNull();

    fireEvent.click(screen.getByText("Planned"));

    expect(screen.getByText("Future LCI")).toBeTruthy();
    expect(screen.queryByText("Active CDB")).toBeNull();
  });

  it("renders the portfolio breakdown for an active investment type", () => {
    mockInvestments.mockReturnValue(
      useQueryStub([makeInvestment({ name: "Selic", amount: 1000 })]) as never,
    );
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText("Portfolio breakdown")).toBeTruthy();
    // Treasury is the default factory type -> its label appears in the breakdown.
    expect(screen.getAllByText("Treasury").length).toBeGreaterThan(0);
  });

  it("pushes to the movements route when Movements is pressed", () => {
    const inv = makeInvestment({ name: "Selic" });
    mockInvestments.mockReturnValue(useQueryStub([inv]) as never);
    renderWithProviders(<InvestmentsScreen />);

    fireEvent.click(screen.getByText("Movements"));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/investment-movements",
      params: { investmentId: inv.id, investmentName: inv.name },
    });
  });

  it("calls useUpdateInvestment when saving a new value", () => {
    const mutation = useMutationStub();
    mockUpdateInvestment.mockReturnValue(mutation as never);
    const inv = makeInvestment({ name: "Selic", amount: 1000, currentValue: null });
    mockInvestments.mockReturnValue(useQueryStub([inv]) as never);
    renderWithProviders(<InvestmentsScreen />);

    fireEvent.click(screen.getByText("Update value"));

    const input = screen.getByDisplayValue("1000");
    fireEvent.change(input, { target: { value: "1500" } });
    fireEvent.click(screen.getByText("Save"));

    expect(mutation.mutate).toHaveBeenCalledWith(
      {
        id: inv.id,
        input: { currentValue: 1500 },
      },
      expect.anything(),
    );
  });

  it("shows the return %, XIRR, and stale warning on a card with a tracked value", () => {
    mockInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "CDB",
          currentValue: 1200,
          valueUpdatedAt: new Date("2020-01-01"),
          returnPercent: 0.12,
          xirr: 0.1,
        }),
      ]) as never,
    );
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText("+12.0%")).toBeTruthy();
    expect(screen.getByText("XIRR +10.0%")).toBeTruthy();
    expect(screen.getByText("Value not updated in 30+ days")).toBeTruthy();
  });

  it("renders a negative return in the expense tone", () => {
    mockInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({ name: "Down", currentValue: 900, returnPercent: -0.05 }),
      ]) as never,
    );
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText("-5.0%")).toBeTruthy();
  });

  it("marks an active investment as planned", () => {
    const mutation = useMutationStub();
    mockUpdateInvestment.mockReturnValue(mutation as never);
    const inv = makeInvestment({ name: "Now", isPlanned: false });
    mockInvestments.mockReturnValue(useQueryStub([inv]) as never);
    renderWithProviders(<InvestmentsScreen />);
    fireEvent.click(screen.getByText("Plan"));
    expect(mutation.mutate).toHaveBeenCalledWith(
      { id: inv.id, input: { isPlanned: true } },
      expect.anything(),
    );
  });

  it("activates a planned investment", () => {
    const mutation = useMutationStub();
    mockUpdateInvestment.mockReturnValue(mutation as never);
    const inv = makeInvestment({ name: "Future", isPlanned: true });
    mockInvestments.mockReturnValue(useQueryStub([inv]) as never);
    renderWithProviders(<InvestmentsScreen />);
    fireEvent.click(screen.getByText("Planned"));
    fireEvent.click(screen.getByText("Activate"));
    expect(mutation.mutate).toHaveBeenCalledWith(
      { id: inv.id, input: { isPlanned: false } },
      expect.anything(),
    );
  });

  it("ignores a non-numeric value update", () => {
    const mutation = useMutationStub();
    mockUpdateInvestment.mockReturnValue(mutation as never);
    const inv = makeInvestment({ name: "Selic", currentValue: 1000 });
    mockInvestments.mockReturnValue(useQueryStub([inv]) as never);
    renderWithProviders(<InvestmentsScreen />);
    fireEvent.click(screen.getByText("Update value"));
    fireEvent.change(screen.getByDisplayValue("1000"), { target: { value: "abc" } });
    fireEvent.click(screen.getByText("Save"));
    expect(mutation.mutate).not.toHaveBeenCalled();
  });

  it("opens the contribution screen when the card body is pressed", () => {
    const inv = makeInvestment({ name: "Selic" });
    mockInvestments.mockReturnValue(useQueryStub([inv]) as never);
    renderWithProviders(<InvestmentsScreen />);
    fireEvent.click(screen.getByText("Selic"));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/investment-contribution",
      params: { investmentId: inv.id, investmentName: inv.name },
    });
  });

  it("shows progress toward a position's target value", () => {
    mockInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({ name: "Selic", amount: 1000, currentValue: 2500, targetValue: 10000 }),
      ]) as never,
    );
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.getByText("Target progress")).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
    expect(screen.getByText(/to go/)).toBeTruthy();
  });

  it("counts a planned position as zero progress toward its target", () => {
    mockInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Planejado",
          amount: 5000,
          currentValue: 5000,
          targetValue: 10000,
          isPlanned: true,
        }),
      ]) as never,
    );
    renderWithProviders(<InvestmentsScreen />);
    fireEvent.click(screen.getByText("Planned"));
    expect(screen.getByText("Target progress")).toBeTruthy();
    expect(screen.getByText("0%")).toBeTruthy();
  });

  it("shows no target bar for a position without a target", () => {
    mockInvestments.mockReturnValue(useQueryStub([makeInvestment({ name: "Selic" })]) as never);
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.queryByText("Target progress")).toBeNull();
  });

  it("hides the CDI hero when there is no summary", () => {
    mockSummary.mockReturnValue(useQueryStub(undefined) as never);
    mockInvestments.mockReturnValue(useQueryStub([makeInvestment({ name: "Selic" })]) as never);
    renderWithProviders(<InvestmentsScreen />);
    expect(screen.queryByText("Active invested")).toBeNull();
    expect(screen.getByText("Selic")).toBeTruthy();
  });

  it("saves a pt-BR value with thousands dots", () => {
    const mutation = useMutationStub();
    mockUpdateInvestment.mockReturnValue(mutation as never);
    const inv = makeInvestment({ name: "Selic", amount: 1000, currentValue: null });
    mockInvestments.mockReturnValue(useQueryStub([inv]) as never);
    renderWithProviders(<InvestmentsScreen />);
    fireEvent.click(screen.getByText("Update value"));
    fireEvent.change(screen.getByDisplayValue("1000"), { target: { value: "1.500,25" } });
    fireEvent.click(screen.getByText("Save"));
    expect(mutation.mutate).toHaveBeenCalledWith(
      { id: inv.id, input: { currentValue: 1500.25 } },
      expect.anything(),
    );
  });
});
