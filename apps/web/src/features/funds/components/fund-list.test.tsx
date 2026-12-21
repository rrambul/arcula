import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { FundList } from "./fund-list";
import {
  makeFund,
  renderWithUser,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "@/test-utils";

const { update, del, batch, spending } = vi.hoisted(() => ({
  update: {
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    variables: undefined as { id: string } | undefined,
  },
  spending: {
    data: [] as unknown[],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  del: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
  batch: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
}));

vi.mock("../api/use-funds", () => ({
  useFunds: vi.fn(() => ({ data: [], isLoading: false, error: null, refetch: vi.fn() })),
  useCreateFund: vi.fn(() => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })),
  useUpdateFund: () => update,
  useDeleteFund: () => del,
  useAddContribution: vi.fn(() => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })),
  useBatchUpdateContributions: () => batch,
  useFundSpending: vi.fn(() => spending),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/features/installments/api/use-installments", () => ({
  useInstallmentPurchases: vi.fn(() => ({ data: [] })),
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
  formatDate: (d: Date) => d.toISOString().slice(0, 10),
  toMonthString: () => "2026-06",
  formatMonthDisplay: (m: string) => m,
}));

import { toast } from "sonner";
import { useFunds, useFundSpending } from "../api/use-funds";
import { useInstallmentPurchases } from "@/features/installments";
const mockUseFunds = vi.mocked(useFunds);
const mockInstallments = vi.mocked(useInstallmentPurchases);

const mockFunds = [
  makeFund({
    name: "Vacation",
    description: "Trip to Europe",
    amount: 5000,
    totalAmount: 7000,
    spent: 2000,
    date: "2026-01-01",
    contributions: [
      {
        id: "c1",
        amount: 2000,
        date: "2026-02-01",
        description: null,
        isPlanned: false,
        fundId: "f1",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  }),
  makeFund({
    name: "Emergency",
    description: null,
    amount: 10000,
    totalAmount: 10000,
    spent: 0,
    date: "2026-01-01",
  }),
];

beforeEach(() => {
  vi.clearAllMocks();
  update.isPending = false;
  update.variables = undefined;
  spending.data = [];
  mockUseFunds.mockReturnValue(useQueryStub(mockFunds) as any);
});

/** Opens a menu by its trigger's name and returns the named entry in it. */
async function menuItem(user: UserEvent, trigger: string, label: string) {
  await user.click(screen.getByRole("button", { name: trigger }));
  return screen.getByRole("menuitem", { name: label });
}

const historyToggle = () => screen.getByRole("button", { name: /Contribution history \(1\)/ });

describe("FundList", () => {
  it("shows loading state", () => {
    mockUseFunds.mockReturnValue(useQueryLoadingStub() as any);
    render(<FundList />);
    expect(screen.getByText("Goals")).toBeInTheDocument();
  });

  it("shows error state with retry, under the same header, without the raw message", async () => {
    const stub = useQueryErrorStub("fail");
    mockUseFunds.mockReturnValue(stub as any);
    const { user } = renderWithUser(<FundList />);
    expect(screen.getByRole("heading", { level: 1, name: "Goals" })).toBeInTheDocument();
    expect(screen.getByText("We couldn't load your goals.")).toBeInTheDocument();
    expect(screen.queryByText(/fail/)).not.toBeInTheDocument();
    await user.click(screen.getByText("Try again"));
    expect(stub.refetch).toHaveBeenCalled();
  });

  it("shows empty state when no funds, with one visible create button and how goals work", () => {
    mockUseFunds.mockReturnValue(useQueryStub([]) as any);
    render(<FundList />);
    expect(screen.getByText("No goals yet")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Each contribution becomes a transaction in its month, under the Goals category.",
      ),
    ).toBeInTheDocument();
    // The header's button keeps its place but is hidden: the empty state holds the one CTA.
    expect(screen.getAllByRole("button", { name: /create/i })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Create your first goal" })).toBeInTheDocument();
  });

  it("names the hint after the page and keeps the header while loading", () => {
    mockUseFunds.mockReturnValue(useQueryLoadingStub() as any);
    render(<FundList />);
    expect(screen.getByRole("button", { name: "About Goals" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create goal" })).toBeInTheDocument();
  });

  it("renders fund names", () => {
    render(<FundList />);
    expect(screen.getByText("Vacation")).toBeInTheDocument();
    expect(screen.getByText("Emergency")).toBeInTheDocument();
  });

  it("renders fund description", () => {
    render(<FundList />);
    expect(screen.getByText("Trip to Europe")).toBeInTheDocument();
  });

  it("shows financial summary for each fund", () => {
    render(<FundList />);
    expect(screen.getByText("R$7000.00")).toBeInTheDocument(); // saved in Vacation
    expect(screen.getByText("R$5000.00")).toBeInTheDocument(); // available for Vacation
  });

  it("sums the goals in an overview strip", () => {
    render(<FundList />);
    expect(screen.getByText("Saved in goals")).toBeInTheDocument();
    expect(screen.getByText("R$17000.00")).toBeInTheDocument();
    expect(screen.getByText("R$15000.00")).toBeInTheDocument();
    // Neither goal has a target.
    expect(screen.getByText("No targets set")).toBeInTheDocument();
  });

  it("titles the goals under a section heading (no h1 → h3 skip)", () => {
    render(<FundList />);
    expect(screen.getByRole("heading", { level: 2, name: "Your goals" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Vacation" })).toBeInTheDocument();
  });

  it("shows Add contribution button for each fund", () => {
    render(<FundList />);
    expect(screen.getAllByText("Add contribution")).toHaveLength(2);
  });

  it("shows contribution history toggle for funds with contributions", () => {
    render(<FundList />);
    expect(historyToggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("expands contribution history on click", async () => {
    const { user } = renderWithUser(<FundList />);
    await user.click(historyToggle());
    expect(historyToggle()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByText("R$2000.00").length).toBeGreaterThan(0);
  });

  it("gives every goal an always-visible actions menu with edit and delete", async () => {
    const { user } = renderWithUser(<FundList />);
    expect(await menuItem(user, "Actions for Vacation", "Edit")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Actions for Emergency" })).toBeInTheDocument();
  });

  it("opens the edit dialog from the menu", async () => {
    const { user } = renderWithUser(<FundList />);
    await user.click(await menuItem(user, "Actions for Vacation", "Edit"));
    expect(screen.getByText("Edit goal")).toBeInTheDocument();
  });

  it("opens delete confirmation that says the deposits go too", async () => {
    const { user } = renderWithUser(<FundList />);
    await user.click(await menuItem(user, "Actions for Vacation", "Delete"));
    expect(screen.getByText("Delete goal")).toBeInTheDocument();
    expect(
      screen.getByText(/Its opening amount, 1 contribution and their transactions are removed/),
    ).toBeInTheDocument();
  });

  it("confirms deletion via the delete mutation", async () => {
    const { user } = renderWithUser(<FundList />);
    await user.click(await menuItem(user, "Actions for Vacation", "Delete"));
    const buttons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(buttons[buttons.length - 1]!);
    await waitFor(() => expect(del.mutateAsync).toHaveBeenCalled());
  });

  it("sends a confirmed contribution back to planned from its menu, with a toast", async () => {
    update.mutate.mockImplementation((_vars, opts?: { onSuccess?: () => void }) =>
      opts?.onSuccess?.(),
    );
    const { user } = renderWithUser(<FundList />);
    await user.click(historyToggle());
    await user.click(
      await menuItem(user, "Actions for the contribution of 2026-02-01", "Mark as planned"),
    );
    expect(update.mutate).toHaveBeenCalledWith(
      { id: "c1", data: { isPlanned: true } },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenCalledWith("Contribution marked as planned");
  });

  it("confirms a planned contribution with a labeled button and shows its note", async () => {
    mockUseFunds.mockReturnValue(
      useQueryStub([
        makeFund({
          name: "Trip",
          contributions: [
            {
              id: "p1",
              amount: 500,
              date: "2026-12-05",
              description: "13th salary",
              isPlanned: true,
              parentId: "x",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ],
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<FundList />);
    await user.click(screen.getByRole("button", { name: /Contribution history/ }));
    expect(screen.getByText("Planned", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("13th salary")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Confirm the contribution of 2026-12-05" }),
    );
    expect(update.mutate).toHaveBeenCalledWith(
      { id: "p1", data: { isPlanned: false } },
      expect.anything(),
    );
  });

  it("disables only the contribution whose switch is saving", async () => {
    update.isPending = true;
    update.variables = { id: "other" };
    const { user } = renderWithUser(<FundList />);
    await user.click(historyToggle());
    expect(
      await menuItem(user, "Actions for the contribution of 2026-02-01", "Mark as planned"),
    ).not.toHaveAttribute("data-disabled");
  });

  it("deletes a contribution after confirmation", async () => {
    const { user } = renderWithUser(<FundList />);
    await user.click(historyToggle());
    await user.click(await menuItem(user, "Actions for the contribution of 2026-02-01", "Delete"));
    const buttons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(buttons[buttons.length - 1]!);
    await waitFor(() => expect(del.mutateAsync).toHaveBeenCalledWith("c1"));
  });

  it("opens the add-contribution dialog", async () => {
    const { user } = renderWithUser(<FundList />);
    await user.click(screen.getAllByText("Add contribution")[0]!);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("lists the goal's spending once that section opens", async () => {
    spending.data = [{ id: "t1", title: "Hotel", amount: 2000, date: "2026-03-10", fundId: "f1" }];
    const { user } = renderWithUser(<FundList />);
    expect(vi.mocked(useFundSpending)).toHaveBeenCalledWith(mockFunds[0]!.id, false);
    await user.click(screen.getByRole("button", { name: /Spending from this goal/ }));
    expect(screen.getByText("Hotel")).toBeInTheDocument();
    expect(vi.mocked(useFundSpending)).toHaveBeenLastCalledWith(mockFunds[0]!.id, true);
  });

  it("explains a negative available amount and keeps zero spending neutral", () => {
    mockUseFunds.mockReturnValue(
      useQueryStub([
        makeFund({ name: "House", totalAmount: 2000, spent: 2650, contributions: [] }),
        makeFund({ name: "Calm", totalAmount: 100, spent: 0, contributions: [] }),
      ]) as any,
    );
    render(<FundList />);
    expect(screen.getByText("You spent R$650.00 more than you saved")).toBeInTheDocument();
    expect(screen.getByText("R$0.00")).toHaveClass("text-muted-foreground");
    // Spending the goal's money is ordinary: ink with a minus, never red.
    expect(screen.getByText("\u2212R$2650.00")).not.toHaveClass("text-negative");
    // Spending past what was saved is the problem, and that stays red.
    expect(screen.getByText("R$-650.00")).toHaveClass("text-negative");
  });

  it("renders goal progress for a fund with a target", () => {
    const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    mockUseFunds.mockReturnValue(
      useQueryStub([
        makeFund({
          name: "Car",
          amount: 7000,
          totalAmount: 7000,
          spent: 0,
          targetAmount: 10000,
          deadline: future,
          contributions: [],
        }),
      ]) as any,
    );
    render(<FundList />);
    expect(screen.getByText("Goal progress")).toBeInTheDocument();
    expect(screen.getByText("R$7000.00 saved of R$10000.00")).toBeInTheDocument();
    expect(screen.getAllByText("70%").length).toBeGreaterThan(0);
    const bar = screen.getByRole("progressbar", { name: "Progress of Car" });
    expect(bar).toHaveAttribute("aria-valuetext", "70%, R$7000.00 of R$10000.00");
    expect(screen.getByText(/30 days left/)).toBeInTheDocument();
  });

  it("puts an overdue goal first and offers to adjust its deadline", async () => {
    mockUseFunds.mockReturnValue(
      useQueryStub([
        makeFund({ name: "Open", contributions: [] }),
        makeFund({
          name: "Car",
          totalAmount: 1000,
          spent: 0,
          targetAmount: 10000,
          deadline: "2020-01-01",
          contributions: [],
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<FundList />);
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Car", "Open"]);
    expect(screen.getByText(/Past deadline/)).toBeInTheDocument();
    expect(screen.getByText("1 goal past its deadline")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Adjust deadline" }));
    expect(screen.getByText("Edit goal")).toBeInTheDocument();
  });

  it("shows 'goal reached' when the target is met", () => {
    mockUseFunds.mockReturnValue(
      useQueryStub([
        makeFund({
          name: "Done",
          amount: 12000,
          totalAmount: 12000,
          spent: 0,
          targetAmount: 10000,
          deadline: "2020-01-01",
          contributions: [],
        }),
      ]) as any,
    );
    render(<FundList />);
    expect(screen.getByText("Goal reached")).toBeInTheDocument();
  });

  it("batch-saves a changed contribution amount", async () => {
    const { user } = renderWithUser(<FundList />);
    await user.click(historyToggle());
    await user.click(screen.getByText("Edit amounts"));
    const input = screen.getByLabelText<HTMLInputElement>("Contribution amount of 2026-02-01");
    expect(input.value).toBe("2000.00");
    await user.clear(input);
    await user.type(input, "2500");
    await user.click(screen.getByText("Save changes (1)"));
    await waitFor(() =>
      expect(batch.mutateAsync).toHaveBeenCalledWith([{ id: "c1", amount: 2500 }]),
    );
  });

  it("shows linked installments when expanded", async () => {
    const fund = makeFund({ name: "Phone", contributions: [] });
    mockUseFunds.mockReturnValue(useQueryStub([fund]) as any);
    mockInstallments.mockReturnValue({
      data: [
        {
          id: "i1",
          title: "iPhone 15",
          numInstallments: 12,
          totalAmount: 6000,
          paidCount: 3,
          description: null,
          fundId: fund.id,
        },
      ],
    } as any);
    const { user } = renderWithUser(<FundList />);
    await user.click(screen.getByRole("button", { name: /Installment purchases/ }));
    expect(screen.getByText("iPhone 15")).toBeInTheDocument();
    // The count and how many were paid, never the total as if it were each installment.
    expect(screen.getByText("12 installments · 3 paid")).toBeInTheDocument();
    expect(screen.getByText("R$6000.00")).toBeInTheDocument();
  });

  it("has no month selector: goals are not month-scoped", () => {
    render(<FundList />);
    // The shared-utils mock makes the removed selector render "2026-06".
    expect(screen.queryByText("2026-06")).not.toBeInTheDocument();
  });

  describe("history and installments open independently", () => {
    const installmentsToggle = () =>
      screen.getByRole("button", { name: /Installment purchases \(1\)/ });
    function renderFundWithBoth() {
      const fund = makeFund({
        name: "Phone",
        contributions: [
          {
            id: "c9",
            amount: 321,
            date: "2026-02-01",
            description: null,
            isPlanned: false,
            parentId: "x",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      });
      mockUseFunds.mockReturnValue(useQueryStub([fund]) as any);
      mockInstallments.mockReturnValue({
        data: [
          {
            id: "i1",
            title: "iPhone 15",
            numInstallments: 12,
            totalAmount: 6000,
            paidCount: 3,
            description: null,
            fundId: fund.id,
          },
        ],
      } as any);
      return renderWithUser(<FundList />);
    }

    it("opening the history leaves the installments closed", async () => {
      const { user } = renderFundWithBoth();
      await user.click(historyToggle());
      expect(screen.getByText("R$321.00")).toBeInTheDocument();
      expect(screen.queryByText("iPhone 15")).not.toBeInTheDocument();
    });

    it("opening the installments leaves the history closed", async () => {
      const { user } = renderFundWithBoth();
      await user.click(installmentsToggle());
      expect(screen.getByText("iPhone 15")).toBeInTheDocument();
      expect(screen.queryByText("R$321.00")).not.toBeInTheDocument();
    });

    it("closing one section keeps the other open", async () => {
      const { user } = renderFundWithBoth();
      await user.click(historyToggle());
      await user.click(installmentsToggle());
      await user.click(installmentsToggle());
      expect(screen.getByText("R$321.00")).toBeInTheDocument();
      expect(screen.queryByText("iPhone 15")).not.toBeInTheDocument();
    });
  });

  it("shows the same available amount on the card and in the contribution dialog", async () => {
    // No server total: both places must fall back to opening + confirmed contributions.
    mockUseFunds.mockReturnValue(
      useQueryStub([
        makeFund({
          name: "Trip",
          amount: 500,
          totalAmount: undefined,
          spent: 0,
          contributions: [
            {
              id: "c1",
              amount: 200,
              date: "2026-02-01",
              description: null,
              isPlanned: false,
              parentId: "x",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ],
        }),
      ]) as any,
    );
    const { user } = renderWithUser(<FundList />);
    expect(screen.getAllByText("R$700.00").length).toBeGreaterThan(0);
    await user.click(screen.getByText("Add contribution"));
    const status = screen.getByText("Available now").parentElement!;
    expect(status).toHaveTextContent("R$700.00");
  });

  describe("when a mutation fails (the global handler shows the error)", () => {
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    it("keeps the amount editor open when the batch save fails", async () => {
      batch.mutateAsync.mockRejectedValueOnce(new Error("boom"));
      const { user } = renderWithUser(<FundList />);
      await user.click(historyToggle());
      await user.click(screen.getByText("Edit amounts"));
      const label = "Contribution amount of 2026-02-01";
      await user.clear(screen.getByLabelText(label));
      await user.type(screen.getByLabelText(label), "2500");
      await user.click(screen.getByText("Save changes (1)"));
      await waitFor(() => expect(batch.mutateAsync).toHaveBeenCalled());
      await flush();
      expect(screen.getByLabelText<HTMLInputElement>(label).value).toBe("2500");
    });

    it("keeps the delete-goal dialog open when the delete fails", async () => {
      del.mutateAsync.mockRejectedValueOnce(new Error("boom"));
      const { user } = renderWithUser(<FundList />);
      await user.click(await menuItem(user, "Actions for Vacation", "Delete"));
      const buttons = screen.getAllByRole("button", { name: "Delete" });
      await user.click(buttons[buttons.length - 1]!);
      await waitFor(() => expect(del.mutateAsync).toHaveBeenCalled());
      await flush();
      expect(screen.getByText("Delete goal")).toBeInTheDocument();
    });

    it("keeps the delete-contribution dialog open when the delete fails", async () => {
      del.mutateAsync.mockRejectedValueOnce(new Error("boom"));
      const { user } = renderWithUser(<FundList />);
      await user.click(historyToggle());
      await user.click(
        await menuItem(user, "Actions for the contribution of 2026-02-01", "Delete"),
      );
      const buttons = screen.getAllByRole("button", { name: "Delete" });
      await user.click(buttons[buttons.length - 1]!);
      await waitFor(() => expect(del.mutateAsync).toHaveBeenCalledWith("c1"));
      await flush();
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });
});
