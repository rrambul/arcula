import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TransactionList } from "./transaction-list";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import {
  makeTransaction,
  makeCategory,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "@/test-utils";
import { useUiStore } from "@/lib/stores/ui-store";

const { update, del, delRecurring, markCardPaid } = vi.hoisted(() => ({
  update: { mutate: vi.fn(), isPending: false },
  del: { mutate: vi.fn(), isPending: false },
  delRecurring: { mutate: vi.fn(), isPending: false },
  markCardPaid: { mutate: vi.fn(), isPending: false },
}));

vi.mock("../api/use-transactions", () => ({
  useTransactions: vi.fn(() => ({ data: [], isLoading: false })),
  useCreateTransaction: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useUpdateTransaction: () => update,
  useDeleteTransaction: () => del,
  useDeleteRecurringGroup: () => delRecurring,
  useMarkTransactionsPaid: () => markCardPaid,
  useCopyMonth: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/features/credit-cards", () => ({
  useCreditCards: vi.fn(() => ({ data: [{ id: "card-1", name: "Nubank" }] })),
  useCreditCardStatements: vi.fn(() => ({
    data: [{ creditCardId: "card-1", cycleStart: "2026-05-11", cycleEnd: "2026-06-10" }],
  })),
}));

const summary = {
  totalIncome: 5000,
  totalExpenses: 3000,
  balance: 2000,
  plannedVsRealized: {
    plannedExpenses: 80,
    realizedExpenses: 150,
    plannedIncome: 0,
    realizedIncome: 5000,
    overdueExpenses: 0,
    overdueIncome: 0,
  },
};

vi.mock("../api/use-summary", () => ({
  useMonthlySummary: vi.fn(() => ({ data: summary, refetch: vi.fn() })),
  useTrendSummary: vi.fn(() => ({ data: [] })),
}));

vi.mock("@/features/categories", () => ({
  useCategories: vi.fn(() => ({
    data: [
      makeCategory({ id: "cat-1", name: "Food", type: "EXPENSE" as any, color: "#ff0000" }),
      makeCategory({ id: "cat-2", name: "Salary", type: "RECEIVABLE" as any, color: "#00ff00" }),
    ],
  })),
}));

vi.mock("@/features/funds", () => ({
  useFunds: vi.fn(() => ({ data: [] })),
}));

vi.mock("../api/use-suggest-category", () => ({
  useSuggestCategory: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));

vi.mock("../api/use-scan-receipt", () => ({
  useScanReceipt: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
  formatDate: (d: Date) => d.toISOString().slice(0, 10),
  toMonthString: () => "2026-06",
  formatMonthDisplay: (m: string) => m,
  toCsv: () => "",
}));

import { useTransactions } from "../api/use-transactions";
import { useMonthlySummary, useTrendSummary } from "../api/use-summary";

// Vision on, so the receipt scan button shows.
vi.mock("@/features/ai-status", () => ({
  useAiStatus: () => ({ data: { enabled: true, vision: true } }),
}));
const mockUseTransactions = vi.mocked(useTransactions);

const mockTransactions = [
  makeTransaction({
    id: "t1",
    title: "Groceries",
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
    amount: 150,
    date: "2026-06-01",
    categoryId: "cat-1",
  }),
  makeTransaction({
    id: "t2",
    title: "Restaurant",
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PLANNED,
    amount: 80,
    date: "2026-06-05",
    categoryId: "cat-1",
    recurringGroupId: "rg-1",
  }),
];

beforeEach(() => {
  vi.clearAllMocks();
  mockUseTransactions.mockReturnValue(useQueryStub(mockTransactions) as any);
});

type RowActionUser = ReturnType<typeof userEvent.setup>;

/** Edit and delete live in each row's "⋯" menu. */
async function chooseRowAction(user: RowActionUser, title: string, action: "Edit" | "Delete") {
  await user.click(screen.getByRole("button", { name: `More actions for ${title}` }));
  await user.click(screen.getByRole("menuitem", { name: `${action}: ${title}` }));
}

describe("TransactionList", () => {
  it("renders page header and month selector", () => {
    render(<TransactionList />);
    expect(screen.getByText("Transactions")).toBeInTheDocument();
    expect(screen.getByText("June 2026")).toBeInTheDocument();
  });

  it("pays the statement closing in the month, last month's charges in its cycle included", async () => {
    const user = userEvent.setup();
    const june = useQueryStub([
      makeTransaction({
        id: "tx-card",
        title: "Card charge",
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PLANNED,
        amount: 200,
        date: "2026-06-03",
        categoryId: "cat-1",
        creditCardId: "card-1",
      }),
      makeTransaction({
        id: "tx-paid",
        title: "Already paid",
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PAID,
        amount: 50,
        date: "2026-06-02",
        categoryId: "cat-1",
        creditCardId: "card-1",
      }),
    ]);
    const may = useQueryStub([
      makeTransaction({
        id: "tx-may",
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PLANNED,
        amount: 30,
        date: "2026-05-20",
        creditCardId: "card-1",
      }),
    ]);
    mockUseTransactions.mockImplementation(
      (filters) => (filters?.month === "2026-05" ? may : june) as any,
    );
    render(<TransactionList />);

    // Pick the card, then the bill banner + action appear.
    await user.selectOptions(screen.getByLabelText("Card"), "card-1");
    expect(screen.getByText(/statement closing Jun 10 · 2 open charges/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pay bill" }));
    await user.click(screen.getByRole("button", { name: "Mark as paid" }));

    // Only the still-unpaid charges are marked.
    expect(markCardPaid.mutate.mock.calls[0]?.[0]).toEqual([
      { id: "tx-may", status: TransactionStatus.PAID },
      { id: "tx-card", status: TransactionStatus.PAID },
    ]);
  });

  it("renders summary cards with formatted values", () => {
    render(<TransactionList />);
    expect(screen.getByText("R$5000.00")).toBeInTheDocument();
    expect(screen.getByText("R$3000.00")).toBeInTheDocument();
    expect(screen.getByText("R$2000.00")).toBeInTheDocument();
    // The balance carries the dashboard's name and what has already happened.
    expect(screen.getByText("Projected balance")).toBeInTheDocument();
    expect(screen.getByText("So far: R$4850.00")).toBeInTheDocument();
  });

  it("shows placeholders, never zeros, while the summary loads", () => {
    vi.mocked(useMonthlySummary).mockReturnValueOnce(useQueryLoadingStub() as any);
    render(<TransactionList />);
    expect(screen.queryByText("R$0.00")).not.toBeInTheDocument();
    expect(screen.queryByText("Projected balance")).not.toBeInTheDocument();
  });

  it("says a failed load failed, with a retry, instead of an empty month", async () => {
    const user = userEvent.setup();
    const failed = useQueryErrorStub();
    mockUseTransactions.mockReturnValue(failed as any);
    render(<TransactionList />);
    expect(screen.getByText("Couldn't load the transactions for June 2026.")).toBeInTheDocument();
    expect(screen.queryByText("No transactions yet")).not.toBeInTheDocument();
    expect(screen.queryByText("R$5000.00")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("renders expense and income as tabs", () => {
    render(<TransactionList />);
    expect(screen.getByRole("tab", { name: "Expenses" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Income" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("heading", { level: 2, name: "Expenses" })).toBeInTheDocument();
  });

  it("says what is late and still to pay, and shows the late rows on a click", async () => {
    const user = userEvent.setup();
    mockUseTransactions.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "late",
          title: "Condo fee",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.OVERDUE,
          amount: 650,
          categoryId: "cat-1",
        }),
        makeTransaction({
          id: "ok",
          title: "Rent",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PAID,
          amount: 2900,
          categoryId: "cat-1",
        }),
      ]) as any,
    );
    render(<TransactionList />);
    expect(screen.getByText("R$80.00 still to pay")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1 overdue bill · R$650.00" }));
    expect(screen.getByLabelText<HTMLSelectElement>("Status").value).toBe(
      TransactionStatus.OVERDUE,
    );
    expect(screen.queryByText("Rent")).not.toBeInTheDocument();
    expect(screen.getByText("Condo fee")).toBeInTheDocument();
  });

  it("counts and totals what the filters leave on screen", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await user.type(screen.getByLabelText("Search transactions..."), "Groceries");
    expect(screen.getByText("1 transaction · R$150.00")).toBeInTheDocument();
  });

  it("marks the rows an investment or a goal deposit wrote into the month", () => {
    mockUseTransactions.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "t-inv",
          title: "Tesouro Selic",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PAID,
          amount: 500,
          date: "2026-06-02",
          categoryId: "cat-1",
          investmentId: "inv-1",
        }),
        makeTransaction({
          id: "t-goal",
          title: "Viagem",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PAID,
          amount: 200,
          date: "2026-06-03",
          categoryId: "cat-1",
          fundContributionId: "fund-child-1",
        }),
      ]) as any,
    );

    render(<TransactionList />);

    expect(screen.getByText("Investment")).toBeInTheDocument();
    expect(screen.getByText("Goal deposit")).toBeInTheDocument();
  });

  it("groups transactions by category", () => {
    render(<TransactionList />);
    expect(screen.getByRole("button", { name: /Food/ })).toBeInTheDocument();
  });

  it("shows transaction titles within groups", () => {
    render(<TransactionList />);
    expect(screen.getByText("Groceries")).toBeInTheDocument();
    expect(screen.getByText("Restaurant")).toBeInTheDocument();
  });

  it("shows ordinary expense rows in ink with a minus, and an overdue one red", () => {
    mockUseTransactions.mockReturnValue(
      useQueryStub([
        mockTransactions[0]!,
        { ...mockTransactions[1]!, status: TransactionStatus.OVERDUE },
      ]) as any,
    );
    render(<TransactionList />);
    expect(screen.getByText("\u2212R$150.00")).not.toHaveClass("text-negative");
    expect(screen.getByText("\u2212R$80.00")).toHaveClass("text-negative");
  });

  it("shows recurring icon for recurring transactions", () => {
    render(<TransactionList />);
    const restaurantRow = screen.getByText("Restaurant").closest("div")!;
    // The repeat icon is decorative; the frequency next to it is what it shows.
    expect(within(restaurantRow).getByText("Monthly")).toBeInTheDocument();
  });

  it("shows the first-run empty state to a user with no history", () => {
    mockUseTransactions.mockReturnValue(useQueryStub([]) as any);
    render(<TransactionList />);
    expect(screen.getByText("No transactions yet")).toBeInTheDocument();
  });

  it("offers to copy last month into an empty month", async () => {
    const user = userEvent.setup();
    vi.mocked(useTrendSummary).mockReturnValue({
      data: [{ month: "2026-05", totalIncome: 5000, totalExpenses: 3000 }],
    } as any);
    // This month is empty; the month before (asked for by month only) has rows.
    mockUseTransactions.mockImplementation(
      (filters) =>
        (filters?.month === "2026-05" ? useQueryStub(mockTransactions) : useQueryStub([])) as any,
    );
    render(<TransactionList />);
    expect(screen.getByText("Nothing recorded in June 2026")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy from May" }));
    expect(
      screen.getByText(/Copy all transactions from May 2026 into June 2026/),
    ).toBeInTheDocument();
    vi.mocked(useTrendSummary).mockReturnValue({ data: [] } as any);
  });

  it("shows loading skeleton", () => {
    mockUseTransactions.mockReturnValue(useQueryLoadingStub() as any);
    render(<TransactionList />);
    expect(screen.queryByText("Groceries")).not.toBeInTheDocument();
  });

  it("shows Add button", () => {
    render(<TransactionList />);
    expect(screen.getByRole("button", { name: "Add transaction" })).toBeInTheDocument();
  });

  it("opens delete confirmation with recurring option", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await chooseRowAction(user, "Restaurant", "Delete"); // has a recurringGroupId
    expect(screen.getByText("Delete transaction")).toBeInTheDocument();
    // The series delete says it takes paid months too.
    expect(
      screen.getByRole("button", { name: "Delete the whole series (including paid months)" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete this one only" })).toBeInTheDocument();
  });

  it("warns that deleting an installment transaction removes the whole purchase", async () => {
    const user = userEvent.setup();
    mockUseTransactions.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "tx-inst",
          title: "TV",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PAID,
          amount: 100,
          date: "2026-06-01",
          categoryId: "cat-1",
          installmentPurchaseId: "ip-1",
          installmentNumber: 3,
        }),
      ]) as any,
    );
    render(<TransactionList />);
    await chooseRowAction(user, "TV", "Delete");
    expect(screen.getByText(/removes the entire purchase/i)).toBeInTheDocument();
  });

  it("collapses category group on click", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    expect(screen.getByText("Groceries")).toBeInTheDocument();
    const categoryButton = screen.getByRole("button", { name: /Food/ });
    await user.click(categoryButton);
    expect(screen.queryByText("Groceries")).not.toBeInTheDocument();
  });

  it("auto-opens the app-wide create dialog when autoCreate is set (deep link)", () => {
    render(<TransactionList autoCreate />);
    expect(useUiStore.getState().newTransaction).toMatchObject({
      open: true,
      type: TransactionType.EXPENSE,
    });
  });

  it("auto-opens the create dialog on the deep link's type", () => {
    render(<TransactionList autoCreate initialType={TransactionType.RECEIVABLE} />);
    expect(useUiStore.getState().newTransaction).toMatchObject({
      open: true,
      type: TransactionType.RECEIVABLE,
    });
  });

  it("tells quick-add which tab is showing, and forgets it on unmount", () => {
    const { unmount } = render(<TransactionList initialType={TransactionType.RECEIVABLE} />);
    expect(useUiStore.getState().pageTransactionType).toBe(TransactionType.RECEIVABLE);

    useUiStore.getState().openNewTransaction();
    expect(useUiStore.getState().newTransaction.type).toBe(TransactionType.RECEIVABLE);

    unmount();
    expect(useUiStore.getState().pageTransactionType).toBeUndefined();
  });

  it("leaves the create dialog closed without a deep link", () => {
    render(<TransactionList />);
    expect(useUiStore.getState().newTransaction.open).toBe(false);
  });

  it("starts on the income tab when initialType is RECEIVABLE", () => {
    render(<TransactionList initialType={TransactionType.RECEIVABLE} />);
    expect(mockUseTransactions.mock.calls.map(([filters]) => filters?.type)).toContain(
      TransactionType.RECEIVABLE,
    );
  });

  it("opens the create dialog from the empty-state CTA", async () => {
    const user = userEvent.setup();
    mockUseTransactions.mockReturnValue(useQueryStub([]) as never);
    render(<TransactionList />);
    const emptyState = screen.getByRole("status");
    await user.click(within(emptyState).getByRole("button", { name: /add transaction/i }));
    expect(useUiStore.getState().newTransaction).toMatchObject({
      open: true,
      type: TransactionType.EXPENSE,
    });
  });

  it("marks a planned transaction as paid", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await user.click(screen.getByLabelText("Mark as paid: Restaurant")); // PLANNED
    expect(update.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: "t2", data: { status: TransactionStatus.PAID } }),
      expect.any(Object),
    );
  });

  it("offers a linked row a link to its source instead of edit, and keeps delete", async () => {
    const user = userEvent.setup();
    mockUseTransactions.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "t-goal",
          title: "Deposit: Japan trip",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PAID,
          amount: 200,
          categoryId: "cat-1",
          fundContributionId: "c-1",
        }),
        makeTransaction({
          id: "t-inv",
          title: "Tesouro Selic",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PAID,
          amount: 500,
          categoryId: "cat-1",
          investmentMovementId: "m-1",
        }),
      ]) as any,
    );
    render(<TransactionList />);
    expect(
      screen.getByRole("link", { name: "Open in Goals: Deposit: Japan trip" }),
    ).toHaveAttribute("href", "/funds");
    expect(
      screen.getByRole("link", { name: "Open in Investments: Tesouro Selic" }),
    ).toHaveAttribute("href", "/investments");
    for (const title of ["Deposit: Japan trip", "Tesouro Selic"]) {
      await user.click(screen.getByRole("button", { name: `More actions for ${title}` }));
      expect(screen.queryByRole("menuitem", { name: `Edit: ${title}` })).not.toBeInTheDocument();
      expect(screen.getByRole("menuitem", { name: `Delete: ${title}` })).toBeInTheDocument();
      await user.keyboard("{Escape}");
    }
    // Deleting says the investment itself stays.
    await chooseRowAction(user, "Tesouro Selic", "Delete");
    expect(screen.getByRole("note")).toHaveTextContent(
      "Deleting it only takes it out of the month: the investment stays as it is.",
    );
    await user.click(screen.getAllByRole("button", { name: "Delete" }).at(-1)!);
    expect(del.mutate.mock.calls[0]?.[0]).toBe("t-inv");
  });

  it("keeps mark-as-paid on a planned linked row", () => {
    mockUseTransactions.mockReturnValue(
      useQueryStub([
        makeTransaction({
          id: "t-goal",
          title: "Deposit: Japan trip",
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PLANNED,
          amount: 200,
          categoryId: "cat-1",
          fundContributionId: "c-1",
        }),
      ]) as any,
    );
    render(<TransactionList />);
    expect(screen.getByLabelText("Mark as paid: Deposit: Japan trip")).toBeInTheDocument();
  });

  it("offers an undo after marking a row paid", async () => {
    const user = userEvent.setup();
    const { toast } = await import("sonner");
    const success = vi.spyOn(toast, "success");
    update.mutate.mockImplementationOnce((_v: unknown, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    render(<TransactionList />);
    await user.click(screen.getByLabelText("Mark as paid: Restaurant"));
    const action = success.mock.calls[0]?.[1]?.action as any;
    action.onClick();
    expect(update.mutate).toHaveBeenLastCalledWith({
      id: "t2",
      data: { status: TransactionStatus.PLANNED },
    });
  });

  it("deletes a single non-recurring transaction", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await chooseRowAction(user, "Groceries", "Delete"); // no recurring group
    const confirmButtons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(confirmButtons[confirmButtons.length - 1]!); // dialog confirm
    expect(del.mutate).toHaveBeenCalledWith("t1", expect.any(Object));
  });

  it("deletes an entire recurring group", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await chooseRowAction(user, "Restaurant", "Delete"); // recurring
    await user.click(
      screen.getByRole("button", { name: "Delete the whole series (including paid months)" }),
    );
    expect(delRecurring.mutate).toHaveBeenCalledWith("rg-1", expect.any(Object));
  });

  it("filters by search term", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await user.type(screen.getByLabelText("Search transactions..."), "Groceries");
    expect(screen.getByText("Groceries")).toBeInTheDocument();
    expect(screen.queryByText("Restaurant")).not.toBeInTheDocument();
  });

  it("filters by status and then clears filters", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await user.selectOptions(screen.getByLabelText("Status"), TransactionStatus.PAID);
    expect(screen.getByText("Groceries")).toBeInTheDocument(); // PAID stays
    expect(screen.queryByText("Restaurant")).not.toBeInTheDocument(); // PLANNED filtered out
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByText("Restaurant")).toBeInTheDocument(); // restored
  });

  it("names the transaction in the grouped rows' action labels", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    expect(screen.getByLabelText("Mark as paid: Restaurant")).toBeInTheDocument();
    // No bin on the row: delete is one step away, in the row's menu.
    expect(screen.queryByRole("button", { name: /^Delete: / })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "More actions for Groceries" }));
    expect(screen.getByRole("menuitem", { name: "Edit: Groceries" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete: Groceries" })).toBeInTheDocument();
  });

  it("offers only the statuses the active tab can have", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    const options = () =>
      Array.from(screen.getByLabelText<HTMLSelectElement>("Status").options).map((o) => o.value);
    expect(options()).toEqual(["ALL", "PLANNED", "PAID", "OVERDUE"]);

    await user.click(screen.getByRole("tab", { name: "Income" }));
    expect(options()).toEqual(["ALL", "PLANNED", "RECEIVED", "OVERDUE"]);
  });

  it("drops a status the new tab can't have, keeps one it can", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    const status = () => screen.getByLabelText<HTMLSelectElement>("Status");

    await user.selectOptions(status(), TransactionStatus.PAID);
    await user.click(screen.getByRole("tab", { name: "Income" }));
    expect(status().value).toBe("ALL");

    await user.selectOptions(status(), TransactionStatus.OVERDUE);
    await user.click(screen.getByRole("tab", { name: "Expenses" }));
    expect(status().value).toBe(TransactionStatus.OVERDUE);
  });

  it("switches to the table view, dropping the category grouping", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    // Grouped view starts out with a collapsible category header.
    expect(screen.getByRole("button", { name: /Food/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByRole("button", { name: /Sort by Date/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Food/ })).not.toBeInTheDocument();
    expect(screen.getByText("Groceries")).toBeInTheDocument();
    expect(screen.getByText("Restaurant")).toBeInTheDocument();
  });

  it("keeps the filters applied in the table view", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await user.click(screen.getByRole("button", { name: "Table" }));
    await user.type(screen.getByLabelText("Search transactions..."), "Groceries");
    expect(screen.getByText("Groceries")).toBeInTheDocument();
    expect(screen.queryByText("Restaurant")).not.toBeInTheDocument();
  });

  it("marks a planned transaction as paid from a table row", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await user.click(screen.getByRole("button", { name: "Table" }));
    await user.click(screen.getByLabelText("Mark as paid: Restaurant"));
    expect(update.mutate).toHaveBeenCalledWith(
      { id: "t2", data: { status: TransactionStatus.PAID } },
      expect.any(Object),
    );
  });

  it("returns to the grouped view", async () => {
    const user = userEvent.setup();
    render(<TransactionList />);
    await user.click(screen.getByRole("button", { name: "Table" }));
    await user.click(screen.getByRole("button", { name: "Grouped" }));
    expect(screen.getByRole("button", { name: /Food/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sort by Date/ })).not.toBeInTheDocument();
  });

  describe("category history", () => {
    it("offers the all-months view only once a specific category is picked", async () => {
      const user = userEvent.setup();
      render(<TransactionList />);
      expect(screen.queryByRole("button", { name: "See all months" })).not.toBeInTheDocument();

      await user.selectOptions(screen.getByLabelText("Category"), "cat-1");
      expect(screen.getByRole("button", { name: "See all months" })).toBeInTheDocument();
    });

    it("withdraws the option when the category filter is cleared again", async () => {
      const user = userEvent.setup();
      render(<TransactionList />);
      await user.selectOptions(screen.getByLabelText("Category"), "cat-1");
      await user.selectOptions(screen.getByLabelText("Category"), "ALL");
      expect(screen.queryByRole("button", { name: "See all months" })).not.toBeInTheDocument();
    });

    it("opens the picked category's full history", async () => {
      const user = userEvent.setup();
      render(<TransactionList />);
      await user.selectOptions(screen.getByLabelText("Category"), "cat-1");
      await user.click(screen.getByRole("button", { name: "See all months" }));
      expect(screen.getByText(/Food — all months/)).toBeInTheDocument();
    });
  });
});
