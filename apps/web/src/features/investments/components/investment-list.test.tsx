import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { toast } from "sonner";
import { InvestmentList } from "./investment-list";
import { InvestmentType, MovementType } from "@arcula/shared-types";
import {
  makeInvestment,
  makeInvestmentMovement,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
  renderWithUser,
} from "@/test-utils";

const { upd, del, addMov, updMov, delMov, batchMov } = vi.hoisted(() => ({
  upd: { mutate: vi.fn(), isPending: false },
  updMov: { mutate: vi.fn(), isPending: false },
  del: { mutate: vi.fn(), isPending: false },
  addMov: { mutate: vi.fn(), isPending: false },
  delMov: { mutate: vi.fn(), isPending: false },
  batchMov: { mutate: vi.fn(), mutateAsync: vi.fn(() => Promise.resolve()), isPending: false },
}));

vi.mock("../api/use-investments", () => ({
  useInvestments: vi.fn(() => ({ data: [], isLoading: false, error: null, refetch: vi.fn() })),
  useInvestmentSummary: vi.fn(() => ({ data: null })),
  useCreateInvestment: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useUpdateInvestment: vi.fn(() => upd),
  useDeleteInvestment: vi.fn(() => del),
  useAddMovement: vi.fn(() => addMov),
  useUpdateMovement: vi.fn(() => updMov),
  useDeleteMovement: vi.fn(() => delMov),
  useBatchUpdateMovements: vi.fn(() => batchMov),
}));

vi.mock("@arcula/shared-utils", async () => {
  const actual =
    await vi.importActual<typeof import("@arcula/shared-utils")>("@arcula/shared-utils");
  return {
    ...actual,
    formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
    formatDate: (d: Date) => d.toISOString().slice(0, 10),
    toMonthString: () => "2026-06",
    formatMonthDisplay: (m: string) => m,
  };
});

import { useInvestments, useInvestmentSummary } from "../api/use-investments";
const mockUseInvestments = vi.mocked(useInvestments);
const mockUseSummary = vi.mocked(useInvestmentSummary);

const mockInvestments = [
  makeInvestment({
    name: "Tesouro Selic 2029",
    type: InvestmentType.TREASURY,
    amount: 10000,
    totalAmount: 12000,
    date: "2026-01-15",
    isPlanned: false,
    notes: "Government bonds",
    movements: [
      makeInvestmentMovement({
        id: "c1",
        type: MovementType.APORTE,
        amount: 2000,
        date: "2026-03-01",
      }),
    ],
  }),
  makeInvestment({
    name: "CDB 120%",
    type: InvestmentType.FIXED_INCOME,
    amount: 5000,
    totalAmount: 5000,
    date: "2026-06-01",
    isPlanned: true,
    notes: null,
  }),
];

/** Opens a menu by its trigger's name and returns the named entry in it. */
async function menuItem(user: UserEvent, trigger: string, label: string) {
  await user.click(screen.getByRole("button", { name: trigger }));
  return screen.getByRole("menuitem", { name: label });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockUseInvestments.mockReturnValue(useQueryStub(mockInvestments) as any);
  mockUseSummary.mockReturnValue({ data: null } as any);
});

describe("InvestmentList", () => {
  it("shows loading state", () => {
    mockUseInvestments.mockReturnValue(useQueryLoadingStub() as any);
    render(<InvestmentList />);
    // No accessible handle: the loading skeleton is decorative divs with no role or label.
    expect(document.querySelectorAll("[class*='animate-pulse']").length).toBeGreaterThan(0);
  });

  it("shows error state with retry", async () => {
    const stub = useQueryErrorStub("fail");
    mockUseInvestments.mockReturnValue(stub as any);
    const { user } = renderWithUser(<InvestmentList />);
    expect(screen.getByText("We couldn't load your investments.")).toBeInTheDocument();
    await user.click(screen.getByText("Try again"));
    expect(stub.refetch).toHaveBeenCalled();
  });

  it("shows empty state when no investments", () => {
    mockUseInvestments.mockReturnValue(useQueryStub([]) as any);
    render(<InvestmentList />);
    expect(screen.getByText("No investments yet")).toBeInTheDocument();
  });

  it("renders investment names", () => {
    render(<InvestmentList />);
    expect(screen.getByText("Tesouro Selic 2029")).toBeInTheDocument();
    expect(screen.getByText("CDB 120%")).toBeInTheDocument();
  });

  it("shows type badges", () => {
    render(<InvestmentList />);
    expect(screen.getAllByText(/Treasury/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Fixed Income/).length).toBeGreaterThan(0);
  });

  it("shows planned badge for planned investments", () => {
    render(<InvestmentList />);
    expect(screen.getAllByText("Planned").length).toBeGreaterThan(0);
  });

  it("renders tabs for all/active/planned", () => {
    render(<InvestmentList />);
    expect(screen.getByText(/All \(/)).toBeInTheDocument();
    expect(screen.getByText(/Active \(/)).toBeInTheDocument();
    expect(screen.getByText(/Planned in /)).toBeInTheDocument();
  });

  it("filters to active tab", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText(/Active \(/));
    expect(screen.getByText("Tesouro Selic 2029")).toBeInTheDocument();
    expect(screen.queryByText("CDB 120%")).not.toBeInTheDocument();
  });

  it("counts movements in the history toggle only, not in a badge too", () => {
    render(<InvestmentList />);
    expect(screen.getByText("Movement history (1)")).toBeInTheDocument();
    expect(screen.queryByText("1 mov.")).not.toBeInTheDocument();
  });

  it("shows each card's next step as a visible button", () => {
    render(<InvestmentList />);
    // The active position asks for its value, the planned one to be confirmed.
    expect(screen.getAllByRole("button", { name: "Update value" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Confirm investment" })).toHaveLength(1);
  });

  it("opens the update-value dialog from a card", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByRole("button", { name: "Update value" }));
    // The mark-to-market dialog mounts with its title + description copy.
    expect(
      screen.getByText("Today's market value of this position.", { exact: false }),
    ).toBeInTheDocument();
  });

  it("offers update value from the menu of a planned card", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(await menuItem(user, "Actions for CDB 120%", "Update value"));
    expect(screen.getByRole("dialog")).toHaveTextContent("CDB 120%");
  });

  it("expands movement history and shows a signed aporte amount", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText("Movement history (1)"));
    expect(screen.getByText("+R$2000.00")).toBeInTheDocument();
  });

  it("flags a planned movement in the history with a Planned badge", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Mixed history",
          amount: 10000,
          totalAmount: 13000,
          movements: [
            makeInvestmentMovement({
              id: "m-active",
              type: MovementType.APORTE,
              amount: 2000,
              date: "2026-02-01",
              isPlanned: false,
            }),
            makeInvestmentMovement({
              id: "m-planned",
              type: MovementType.APORTE,
              amount: 1000,
              date: "2026-07-01",
              isPlanned: true,
            }),
          ],
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    // Expanding the history surfaces exactly one new "Planned" badge — the
    // planned movement — distinguishing it from the realized aporte.
    const before = screen.queryAllByText("Planned").length;
    await user.click(screen.getByText("Movement history (2)"));
    expect(screen.queryAllByText("Planned")).toHaveLength(before + 1);
  });

  it("confirms a planned movement right on its row", async () => {
    const success = vi.spyOn(toast, "success");
    updMov.mutate.mockImplementation((_vars, opts) => opts?.onSuccess?.());
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          id: "inv-p",
          name: "With planned aporte",
          movements: [
            makeInvestmentMovement({ id: "m-p", amount: 500, date: "2026-07-01", isPlanned: true }),
          ],
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText("Movement history (1)"));
    await user.click(screen.getByRole("button", { name: "Confirm: Contribution on 2026-07-01" }));
    expect(updMov.mutate).toHaveBeenCalledWith(
      { investmentId: "inv-p", movementId: "m-p", data: { isPlanned: false } },
      expect.anything(),
    );
    expect(success).toHaveBeenCalledWith("Movement confirmed");
  });

  it("shows a withdrawal (resgate) movement with a negative amount", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "With Resgate",
          amount: 10000,
          totalAmount: 8000,
          movements: [
            makeInvestmentMovement({
              id: "w1",
              type: MovementType.RESGATE,
              amount: 2000,
              date: "2026-03-01",
            }),
          ],
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText("Movement history (1)"));
    // Taking money out is not a loss: a minus sign in ink, not red.
    const amount = screen.getByText("\u2212R$2000.00");
    expect(amount).not.toHaveClass("text-negative");
    expect(screen.getByText("Withdrawal")).toBeInTheDocument();
  });

  it("offers to set a benchmark on a position that could project its yield, opening the edit form", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    const buttons = screen.getAllByRole("button", { name: "Set a benchmark to project yield" });
    expect(buttons.length).toBeGreaterThan(0);
    await user.click(buttons[0]!);
    expect(screen.getByText("Edit investment")).toBeInTheDocument();
    expect(screen.getByLabelText("Benchmark (optional)")).toBeInTheDocument();
  });

  it("shows investment notes", () => {
    render(<InvestmentList />);
    expect(screen.getByText("Government bonds")).toBeInTheDocument();
  });

  it("puts edit, delete, add movement and mark as planned in an always-visible menu", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    const trigger = screen.getByRole("button", { name: "Actions for Tesouro Selic 2029" });
    expect(trigger.className).not.toMatch(/opacity-0/);
    await user.click(trigger);
    for (const name of ["Add movement", "Mark as planned", "Edit", "Delete"]) {
      expect(screen.getByRole("menuitem", { name })).toBeInTheDocument();
    }
    // The card already shows "Update value" as a button, so the menu leaves it out.
    expect(screen.queryByRole("menuitem", { name: "Update value" })).not.toBeInTheDocument();
  });

  it("opens delete confirmation", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(await menuItem(user, "Actions for Tesouro Selic 2029", "Delete"));
    expect(screen.getByText("Delete investment")).toBeInTheDocument();
  });

  it("shows portfolio breakdown for active investments", () => {
    render(<InvestmentList />);
    expect(screen.getByText("Portfolio breakdown")).toBeInTheDocument();
  });

  it("shows total return and per-position return when a position is marked to market", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Marked",
          type: InvestmentType.TREASURY,
          amount: 10000,
          totalAmount: 10000,
          currentValue: 11000,
          returnAmount: 1000,
          returnPercent: 0.1,
          isPlanned: false,
        }),
      ]) as any,
    );
    render(<InvestmentList />);
    // Portfolio-level card
    expect(screen.getByText("Total return")).toBeInTheDocument();
    // "Return" label appears on the position chip and the returns-table header
    expect(screen.getAllByText("Return").length).toBeGreaterThan(0);
    // +R$1000.00 appears on both the portfolio card and the position chip
    expect(screen.getAllByText(/\+R\$1000\.00/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\+10%/).length).toBeGreaterThan(0);
  });

  it("renders a negative return when current value is below cost basis", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Down",
          amount: 10000,
          totalAmount: 10000,
          currentValue: 9000,
          returnAmount: -1000,
          returnPercent: -0.1,
          isPlanned: false,
        }),
      ]) as any,
    );
    render(<InvestmentList />);
    expect(screen.getByText("Total return")).toBeInTheDocument();
    // A loss keeps its red, next to the minus sign and the ▼ glyph.
    const losses = screen.getAllByText(/\u2212R\$1000\.00/);
    expect(losses.length).toBeGreaterThan(0);
    expect(losses[0]!.closest(".text-negative")).not.toBeNull();
    expect(screen.getAllByText(/-10%/).length).toBeGreaterThan(0);
  });

  it("hides the total return card when no position is marked", () => {
    render(<InvestmentList />);
    expect(screen.queryByText("Total return")).not.toBeInTheDocument();
  });

  it("shows the declared benchmark as a badge", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({ name: "CDB 110", benchmarkType: "CDI", benchmarkValue: 110 }),
      ]) as any,
    );
    render(<InvestmentList />);
    expect(screen.getByText("Treasury / Government Bonds · 110% CDI")).toBeInTheDocument();
  });

  it("renders IPCA, prefixed and Ibovespa benchmark badges", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({ name: "IPCA bond", benchmarkType: "IPCA", benchmarkValue: 5.5 }),
        makeInvestment({ name: "Pre bond", benchmarkType: "PREFIXED", benchmarkValue: 11 }),
        makeInvestment({ name: "Stocks", benchmarkType: "IBOV", benchmarkValue: null }),
      ]) as any,
    );
    render(<InvestmentList />);
    expect(screen.getByText(/· IPCA \+ 5\.5%$/)).toBeInTheDocument();
    expect(screen.getByText(/· Pre 11%$/)).toBeInTheDocument();
    expect(screen.getByText(/· Ibovespa$/)).toBeInTheDocument();
  });

  it("confirms a planned investment from its card, with a toast", async () => {
    const success = vi.spyOn(toast, "success");
    upd.mutate.mockImplementation((_vars, opts) => opts?.onSuccess?.());
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByRole("button", { name: "Confirm investment" }));
    expect(upd.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { isPlanned: false } }),
      expect.anything(),
    );
    expect(success).toHaveBeenCalledWith("Investment confirmed");
  });

  it("marks an active investment as planned from its menu", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(await menuItem(user, "Actions for Tesouro Selic 2029", "Mark as planned"));
    expect(upd.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { isPlanned: true } }),
      expect.anything(),
    );
  });

  it("confirms an investment deletion", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(await menuItem(user, "Actions for Tesouro Selic 2029", "Delete"));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(del.mutate).toHaveBeenCalled();
  });

  it("opens the add-movement dialog from a card", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(await menuItem(user, "Actions for Tesouro Selic 2029", "Add movement"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Add movement");
  });

  it("asks before deleting a movement, naming it and its transaction", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText("Movement history (1)"));
    await user.click(
      await menuItem(user, "Actions: Contribution on 2026-03-01", "Delete movement"),
    );
    // Nothing is deleted until the dialog is confirmed.
    expect(delMov.mutate).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Contribution of R$2000.00 on 2026-03-01.");
    expect(dialog).toHaveTextContent("The transaction it wrote into the month is deleted too.");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(delMov.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ movementId: "c1" }),
      expect.anything(),
    );
  });

  it("batch-edits movement amounts and saves only the changed rows", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    // Expand history, then enter inline batch-edit mode.
    await user.click(screen.getByText("Movement history (1)"));
    await user.click(screen.getByText("Edit amounts"));
    // The aporte amount becomes an editable number input seeded with 2000.
    const input = screen.getByLabelText<HTMLInputElement>("Contribution amount on 2026-03-01");
    expect(input).toHaveValue(2000);
    // Change it to a new valid amount.
    await user.clear(input);
    await user.type(input, "2500");
    // One row changed -> Save button enabled with the count.
    const saveButton = screen.getByRole("button", { name: "Save changes (1)" });
    expect(saveButton).not.toBeDisabled();
    await user.click(saveButton);
    expect(batchMov.mutateAsync).toHaveBeenCalledWith({
      investmentId: mockInvestments[0]!.id,
      items: [{ movementId: "c1", amount: 2500 }],
    });
  });

  it("disables the Save changes button when no amount actually changed", async () => {
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText("Movement history (1)"));
    await user.click(screen.getByText("Edit amounts"));
    expect(screen.getByRole("button", { name: "Save changes (0)" })).toBeDisabled();
  });

  it("names each batch-edit amount input after its movement's type and date", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Two movements",
          isPlanned: false,
          movements: [
            makeInvestmentMovement({ id: "a", type: MovementType.APORTE, date: "2026-03-01" }),
            makeInvestmentMovement({ id: "r", type: MovementType.RESGATE, date: "2026-04-10" }),
          ],
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText("Edit amounts"));
    expect(screen.getByLabelText("Contribution amount on 2026-03-01")).toBeInTheDocument();
    expect(screen.getByLabelText("Withdrawal amount on 2026-04-10")).toBeInTheDocument();
    expect(screen.queryByLabelText("Edit amounts")).not.toBeInTheDocument();
  });

  it("stays in batch-edit mode, without a success toast, when the save fails", async () => {
    const success = vi.spyOn(toast, "success");
    batchMov.mutateAsync.mockImplementationOnce(() => Promise.reject(new Error("boom")));
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText("Movement history (1)"));
    await user.click(screen.getByText("Edit amounts"));
    await user.clear(screen.getByLabelText("Contribution amount on 2026-03-01"));
    await user.type(screen.getByLabelText("Contribution amount on 2026-03-01"), "2500");
    await user.click(screen.getByRole("button", { name: "Save changes (1)" }));
    // Without a catch, the rejection escapes the click handler and Vitest fails
    // the run on the unhandled rejection.
    await waitFor(() => expect(batchMov.mutateAsync).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.getByLabelText("Contribution amount on 2026-03-01")).toHaveValue(2500);
    expect(success).not.toHaveBeenCalled();
  });

  it("shows only money actually invested in the Total invested tile, not planned money", () => {
    // The API's projectedTotal (17000) also counts the 5000 planned CDB, which the
    // tile beside it shows on its own.
    mockUseSummary.mockReturnValue({
      data: {
        projectedTotal: 17000,
        totalPlanned: 5000,
        activeCdiYield: { annualRate: 0.15, projectedTotal12m: 0, projectedYield12m: 0 },
      },
    } as any);
    render(<InvestmentList />);
    // 10000 opening amount + 2000 aporte; the planned CDB is left out.
    expect(screen.getByText("Invested by month end").nextElementSibling).toHaveTextContent(
      "R$12000.00",
    );
    expect(screen.getByText("Planned this month").nextElementSibling).toHaveTextContent(
      "R$5000.00",
    );
  });

  it("shows the API's projectedTotal, planned money included, in the Projected by month end tile", () => {
    mockUseSummary.mockReturnValue({
      data: {
        projectedTotal: 17000,
        totalPlanned: 5000,
        activeCdiYield: { annualRate: 0.15, projectedTotal12m: 0, projectedYield12m: 0 },
      },
    } as any);
    render(<InvestmentList />);
    // The label sits next to its "i" hint, so the value is the label row's sibling.
    const label = screen.getByText("Projected by month end");
    expect(label.parentElement?.nextElementSibling).toHaveTextContent("R$17000.00");
  });

  it("shows the planned-tab empty state when nothing is planned this month", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([makeInvestment({ name: "Only active", isPlanned: false })]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText(/Planned in /));
    expect(screen.getByText(/^Nothing planned for /)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Plan an investment" }));
    // The create dialog opens with "planned" already ticked.
    expect(screen.getByRole("checkbox", { name: "Not invested yet (planned)" })).toBeChecked();
  });

  it("shows the active-tab empty state when nothing is active", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({ name: "Only planned", isPlanned: true, date: "2026-06-01" }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    await user.click(screen.getByText(/Active \(/));
    expect(screen.getByText("No active investments")).toBeInTheDocument();
  });

  it("shows per-position XIRR when a position is marked", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Marked",
          amount: 10000,
          totalAmount: 10000,
          currentValue: 11000,
          returnAmount: 1000,
          returnPercent: 0.1,
          xirr: 0.16,
          isPlanned: false,
        }),
      ]) as any,
    );
    render(<InvestmentList />);
    expect(screen.getAllByText(/Annual \(XIRR\)/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("+16% a year").length).toBeGreaterThan(0);
  });

  it("shows the portfolio XIRR, % of CDI and real return", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Marked",
          amount: 10000,
          totalAmount: 10000,
          currentValue: 11000,
          returnAmount: 1000,
          returnPercent: 0.1,
          xirr: 0.16,
          isPlanned: false,
        }),
      ]) as any,
    );
    mockUseSummary.mockReturnValue({
      data: {
        xirr: 0.16,
        cdiPercent: 1.12,
        realReturn: 0.059,
        projectedTotal: 11000,
        totalPlanned: 0,
        activeCdiYield: { annualRate: 0.15, projectedTotal12m: 0, projectedYield12m: 0 },
      },
    } as any);
    render(<InvestmentList />);
    expect(screen.getByText(/Your return \(XIRR\)/)).toBeInTheDocument();
    expect(screen.getByText(/112% of CDI/)).toBeInTheDocument();
    expect(screen.getByText("· 5.9% above inflation")).toBeInTheDocument();
  });

  it("says below inflation when the real return is negative", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({ name: "Marked", currentValue: 11000, isPlanned: false }),
      ]) as any,
    );
    mockUseSummary.mockReturnValue({
      data: {
        xirr: 0.02,
        cdiPercent: 0.2,
        realReturn: -0.02,
        projectedTotal: 11000,
        totalPlanned: 0,
        activeCdiYield: { annualRate: 0.15, projectedTotal12m: 0, projectedYield12m: 0 },
      },
    } as any);
    render(<InvestmentList />);
    expect(screen.getByText("· 2% below inflation")).toBeInTheDocument();
    expect(screen.queryByText(/above inflation/)).not.toBeInTheDocument();
  });

  it("never shows a failed month summary as zeros", async () => {
    const refetch = vi.fn();
    mockUseSummary.mockReturnValue({
      data: undefined,
      error: new Error("boom"),
      isLoading: false,
      isPlaceholderData: false,
      refetch,
    } as any);
    const { user } = renderWithUser(<InvestmentList />);
    expect(screen.getByText(/We couldn't load the figures for/)).toBeInTheDocument();
    expect(screen.queryByText("Invested by month end")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("dims the figures while another month loads", () => {
    mockUseSummary.mockReturnValue({
      data: {
        projectedTotal: 1,
        totalPlanned: 0,
        activeCdiYield: { annualRate: 0.15, projectedTotal12m: 0, projectedYield12m: 0 },
      },
      isPlaceholderData: true,
    } as any);
    render(<InvestmentList />);
    const busy = screen.getByText("Invested by month end").closest("[aria-busy]");
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(busy).toHaveClass("opacity-60");
  });

  it("hides the real-return line when it is unavailable", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Marked",
          amount: 10000,
          totalAmount: 10000,
          currentValue: 11000,
          returnAmount: 1000,
          returnPercent: 0.1,
          xirr: 0.16,
          isPlanned: false,
        }),
      ]) as any,
    );
    mockUseSummary.mockReturnValue({
      data: {
        xirr: 0.16,
        cdiPercent: 1.12,
        realReturn: null,
        projectedTotal: 11000,
        totalPlanned: 0,
        activeCdiYield: { annualRate: 0.15, projectedTotal12m: 0, projectedYield12m: 0 },
      },
    } as any);
    render(<InvestmentList />);
    expect(screen.queryByText(/above inflation/)).not.toBeInTheDocument();
  });

  it("defaults to the cards view and switches to the returns table", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Marked",
          type: InvestmentType.TREASURY,
          amount: 10000,
          totalAmount: 10000,
          currentValue: 11000,
          returnAmount: 1000,
          returnPercent: 0.1,
          isPlanned: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    // Cards view: the per-position card chip renders, the returns table does not.
    expect(screen.queryByText("Returns by asset")).not.toBeInTheDocument();
    // Switch to table view via the toggle.
    await user.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByText("Returns by asset")).toBeInTheDocument();
    // Back to cards hides the table again.
    await user.click(screen.getByRole("button", { name: "Cards" }));
    expect(screen.queryByText("Returns by asset")).not.toBeInTheDocument();
  });

  it("renders the sort control and reorders positions by name", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          id: "z",
          name: "Zeta fund",
          type: InvestmentType.STOCKS,
          amount: 9000,
          totalAmount: 9000,
          isPlanned: false,
        }),
        makeInvestment({
          id: "a",
          name: "Alpha fund",
          type: InvestmentType.STOCKS,
          amount: 100,
          totalAmount: 100,
          isPlanned: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    const sortSelect = screen.getByLabelText("Sort by");
    expect(sortSelect).toBeInTheDocument();
    // Default sort is by current value desc: Zeta (9000) before Alpha (100).
    let titles = screen.getAllByText(/fund/).map((el) => el.textContent);
    expect(titles).toEqual(["Zeta fund", "Alpha fund"]);
    // Sort by name asc: Alpha before Zeta.
    await user.selectOptions(sortSelect, "name");
    titles = screen.getAllByText(/fund/).map((el) => el.textContent);
    expect(titles).toEqual(["Alpha fund", "Zeta fund"]);
  });

  it("filters positions by investment type", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          id: "t1",
          name: "Treasury one",
          type: InvestmentType.TREASURY,
          isPlanned: false,
        }),
        makeInvestment({
          id: "s1",
          name: "Stock one",
          type: InvestmentType.STOCKS,
          isPlanned: false,
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    const typeSelect = screen.getByLabelText("Type");
    expect(typeSelect).toBeInTheDocument();
    await user.selectOptions(typeSelect, InvestmentType.STOCKS);
    expect(screen.getByText("Stock one")).toBeInTheDocument();
    expect(screen.queryByText("Treasury one")).not.toBeInTheDocument();
  });

  it("tracks progress toward a position's target value", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Tesouro alvo",
          amount: 10000,
          totalAmount: 10000,
          currentValue: 25000,
          targetValue: 100000,
          isPlanned: false,
          movements: [],
        }),
      ]) as any,
    );
    render(<InvestmentList />);
    const card = screen.getByText("Tesouro alvo").closest("[class*='rounded']")!.parentElement!;
    expect(within(card).getByText("Target progress")).toBeInTheDocument();
    expect(within(card).getByText("R$25000.00 / R$100000.00")).toBeInTheDocument();
    expect(within(card).getByText("25%")).toBeInTheDocument();
    expect(within(card).getByText("R$75000.00 to go")).toBeInTheDocument();
  });

  it("calls out a target that has been reached", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "Reserva pronta",
          amount: 30000,
          totalAmount: 30000,
          currentValue: 32000,
          targetValue: 30000,
          isPlanned: false,
          movements: [],
        }),
      ]) as any,
    );
    render(<InvestmentList />);
    expect(screen.getByText("Target reached")).toBeInTheDocument();
  });

  it("counts only invested money — planned positions and planned movements don't", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          id: "p1",
          name: "Planejado",
          amount: 5000,
          totalAmount: 5000,
          currentValue: 5000,
          targetValue: 10000,
          isPlanned: true,
          movements: [],
        }),
        makeInvestment({
          id: "a1",
          name: "Ativo",
          amount: 2000,
          totalAmount: 7000,
          currentValue: null,
          targetValue: 10000,
          isPlanned: false,
          movements: [
            makeInvestmentMovement({
              id: "m1",
              type: MovementType.APORTE,
              amount: 1000,
              isPlanned: false,
            }),
            makeInvestmentMovement({
              id: "m2",
              type: MovementType.APORTE,
              amount: 4000,
              isPlanned: true,
            }),
          ],
        }),
      ]) as any,
    );
    render(<InvestmentList />);
    // Planned position: nothing invested yet, so the bar sits at zero.
    const planned = screen.getByText("Planejado").closest("[class*='rounded']")!.parentElement!;
    expect(within(planned).getByText("R$0.00 / R$10000.00")).toBeInTheDocument();
    expect(within(planned).getByText("R$10000.00 to go")).toBeInTheDocument();
    // Active position: initial + the realized aporte only (the planned one is ignored).
    const active = screen.getByText("Ativo").closest("[class*='rounded']")!.parentElement!;
    expect(within(active).getByText("R$3000.00 / R$10000.00")).toBeInTheDocument();
    expect(within(active).getByText("30%")).toBeInTheDocument();
  });

  it("shows no target bar when the position has no target", () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([makeInvestment({ name: "Sem alvo", isPlanned: false, movements: [] })]) as any,
    );
    render(<InvestmentList />);
    expect(screen.queryByText("Target progress")).not.toBeInTheDocument();
  });

  it("shows proventos, yield on cost and a provento entry in history", async () => {
    mockUseInvestments.mockReturnValue(
      useQueryStub([
        makeInvestment({
          name: "FII XPLG",
          amount: 10000,
          totalAmount: 10000,
          isPlanned: false,
          movements: [
            makeInvestmentMovement({ type: MovementType.PROVENTO, amount: 250, isPlanned: false }),
          ],
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<InvestmentList />);
    // Card summary: income received + yield on cost (250 / 10000 = 2.5%)
    expect(screen.getByText("Income received")).toBeInTheDocument();
    expect(screen.getByText(/2\.5% yield on cost/)).toBeInTheDocument();
    // Provento appears in the movement history
    await user.click(screen.getByText("Movement history (1)"));
    expect(screen.getByText("Income (dividend/JCP)")).toBeInTheDocument();
  });
});
