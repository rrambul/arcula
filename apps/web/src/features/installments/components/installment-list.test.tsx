import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { InstallmentList } from "./installment-list";
import {
  makeInstallmentPurchase,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "@/test-utils";

vi.mock("../api/use-installments", () => ({
  useInstallmentPurchases: vi.fn(() => ({
    data: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  })),
  useCreateInstallmentPurchase: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useUpdateInstallmentPurchase: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useDeleteInstallmentPurchase: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useConfirmInstallmentPurchase: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useBulkUpdateInstallmentTransactions: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useBulkDeleteInstallmentTransactions: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useRescheduleInstallmentPurchase: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));

vi.mock("@/features/credit-cards", () => ({
  useCreditCards: vi.fn(() => ({ data: [] })),
}));
vi.mock("@/features/categories", () => ({
  useCategories: vi.fn(() => ({ data: [] })),
}));
vi.mock("@/features/funds", () => ({
  useFunds: vi.fn(() => ({ data: [] })),
}));

const { update } = vi.hoisted(() => ({ update: { mutate: vi.fn(), isPending: false } }));
vi.mock("@/features/transactions/api/use-transactions", () => ({
  useUpdateTransaction: () => update,
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
  formatDate: (d: Date) => d.toISOString().slice(0, 10),
  toMonthString: () => "2026-06",
  formatMonthDisplay: (m: string) => m,
  // The mounted (closed) create dialog computes its elapsed-installment count.
  buildInstallmentSchedule: () => [],
}));

import { useInstallmentPurchases } from "../api/use-installments";
import { useCreditCards } from "@/features/credit-cards";
const mockUseInstallments = vi.mocked(useInstallmentPurchases);

const mockPurchases = [
  makeInstallmentPurchase({
    title: "Laptop",
    description: "MacBook Pro",
    totalAmount: 6000,
    numInstallments: 12,
    firstInstallmentDate: "2026-01-15",
    creditCardId: "cc-1",
    paidCount: 5,
    transactions: [
      {
        id: "t1",
        title: "1/12",
        date: "2026-01-15",
        amount: 500,
        status: "PAID",
        installmentNumber: 1,
      },
      {
        id: "t2",
        title: "2/12",
        date: "2026-02-15",
        amount: 500,
        status: "PAID",
        installmentNumber: 2,
      },
      {
        id: "t3",
        title: "3/12",
        date: "2026-03-15",
        amount: 500,
        status: "PAID",
        installmentNumber: 3,
      },
      {
        id: "t4",
        title: "4/12",
        date: "2026-04-15",
        amount: 500,
        status: "PAID",
        installmentNumber: 4,
      },
      {
        id: "t5",
        title: "5/12",
        date: "2026-05-15",
        amount: 500,
        status: "PAID",
        installmentNumber: 5,
      },
      {
        id: "t6",
        title: "6/12",
        date: "2026-06-15",
        amount: 500,
        status: "PLANNED",
        installmentNumber: 6,
      },
    ],
  }),
  makeInstallmentPurchase({
    title: "Phone",
    description: null,
    totalAmount: 3000,
    numInstallments: 6,
    firstInstallmentDate: "2026-03-01",
    paidCount: 6,
    transactions: [
      {
        id: "t7",
        title: "1/6",
        date: "2026-03-01",
        amount: 500,
        status: "PAID",
        installmentNumber: 1,
      },
      {
        id: "t8",
        title: "2/6",
        date: "2026-04-01",
        amount: 500,
        status: "PAID",
        installmentNumber: 2,
      },
      {
        id: "t9",
        title: "3/6",
        date: "2026-05-01",
        amount: 500,
        status: "PAID",
        installmentNumber: 3,
      },
      {
        id: "t10",
        title: "4/6",
        date: "2026-06-01",
        amount: 500,
        status: "PAID",
        installmentNumber: 4,
      },
      {
        id: "t11",
        title: "5/6",
        date: "2026-07-01",
        amount: 500,
        status: "PAID",
        installmentNumber: 5,
      },
      {
        id: "t12",
        title: "6/6",
        date: "2026-08-01",
        amount: 500,
        status: "PAID",
        installmentNumber: 6,
      },
    ],
  }),
];

const plannedPurchase = makeInstallmentPurchase({
  title: "Sofa",
  description: null,
  totalAmount: 1200,
  numInstallments: 4,
  firstInstallmentDate: "2026-09-01",
  paidCount: 0,
  isPlanned: true,
  transactions: [
    {
      id: "s1",
      title: "1/4",
      date: "2026-09-01",
      amount: 300,
      status: "PLANNED",
      installmentNumber: 1,
    },
    {
      id: "s2",
      title: "2/4",
      date: "2026-10-01",
      amount: 300,
      status: "PLANNED",
      installmentNumber: 2,
    },
    {
      id: "s3",
      title: "3/4",
      date: "2026-11-01",
      amount: 300,
      status: "PLANNED",
      installmentNumber: 3,
    },
    {
      id: "s4",
      title: "4/4",
      date: "2026-12-01",
      amount: 300,
      status: "PLANNED",
      installmentNumber: 4,
    },
  ],
});

/** A card purchase that was never split — the noise the 2x+ toggle hides. */
const singlePurchase = makeInstallmentPurchase({
  title: "Headphones",
  description: null,
  totalAmount: 400,
  numInstallments: 1,
  firstInstallmentDate: "2026-06-10",
  paidCount: 0,
  transactions: [
    {
      id: "h1",
      title: "1/1",
      date: "2026-06-10",
      amount: 400,
      status: "PLANNED",
      installmentNumber: 1,
    },
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  // The view toggle persists to localStorage — start every test on the default.
  window.localStorage.clear();
  mockUseInstallments.mockReturnValue(useQueryStub(mockPurchases) as any);
});

/** Opens a menu by its trigger's name and returns the named entry in it. */
function menuItem(trigger: string, label: string) {
  fireEvent.keyDown(screen.getByRole("button", { name: trigger }), { key: "Enter" });
  return screen.getByRole("menuitem", { name: label });
}

/** Leave the default table view for the card view. */
function showCards() {
  fireEvent.click(screen.getByRole("button", { name: "Details" }));
}

describe("InstallmentList", () => {
  it("shows loading state", () => {
    mockUseInstallments.mockReturnValue(useQueryLoadingStub() as any);
    render(<InstallmentList />);
    expect(document.querySelectorAll("[class*='animate-pulse']").length).toBeGreaterThan(0);
  });

  it("keeps the header on a failed load and says so in plain words, with a retry", () => {
    const stub = useQueryErrorStub("oops");
    mockUseInstallments.mockReturnValue(stub as any);
    render(<InstallmentList />);
    expect(screen.getByRole("heading", { level: 1, name: "Installments" })).toBeInTheDocument();
    expect(screen.getByText("Couldn't load your installment purchases.")).toBeInTheDocument();
    expect(screen.queryByText(/oops/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Try again"));
    expect(stub.refetch).toHaveBeenCalled();
  });

  it("renders page title and add button", () => {
    render(<InstallmentList />);
    expect(screen.getByText("Installments")).toBeInTheDocument();
    expect(screen.getByText("New installment purchase")).toBeInTheDocument();
  });

  it("shows summary stats", () => {
    render(<InstallmentList />);
    expect(screen.getByText("Still to pay")).toBeInTheDocument();
    expect(screen.getByText("1 active purchase · 1 completed")).toBeInTheDocument();
  });

  it("labels the sum of one parcela per active purchase as what you pay per month, not an average", () => {
    render(<InstallmentList />);
    expect(screen.queryByText("Monthly avg.")).not.toBeInTheDocument();
    // Laptop is the only active purchase: one 500 parcela a month.
    const tile = screen.getByText("Active installments per month").parentElement!.parentElement!;
    expect(tile).toHaveTextContent("R$500.00");
  });

  it("renders active tab with purchase cards", () => {
    render(<InstallmentList />);
    showCards();
    expect(screen.getByText("Laptop")).toBeInTheDocument();
  });

  it("uses translated labels for amounts and the payment timeline", () => {
    render(<InstallmentList />);
    showCards();
    expect(screen.getAllByText("Total").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Per installment").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Payment timeline").length).toBeGreaterThan(0);
  });

  it("shows completed tab with completed purchases", () => {
    render(<InstallmentList />);
    fireEvent.click(screen.getByRole("tab", { name: /Completed/ }));
    expect(screen.getByText("Phone")).toBeInTheDocument();
  });

  it("shows progress for active purchase", () => {
    render(<InstallmentList />);
    showCards();
    expect(screen.getByText("5/12")).toBeInTheDocument();
  });

  it("shows description when present", () => {
    render(<InstallmentList />);
    showCards();
    expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
  });

  it("switches to month view", () => {
    render(<InstallmentList />);
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    expect(screen.getByText("June 2026")).toBeInTheDocument();
  });

  it("labels the month's full amount as its total, apart from what is still pending", () => {
    render(<InstallmentList />);
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    // June holds Laptop's unpaid 500 and Phone's paid 500.
    expect(screen.getByText("Total for June 2026").parentElement).toHaveTextContent("R$1000.00");
    expect(screen.getAllByText("Pending")[0]!.parentElement).toHaveTextContent("R$500.00");
  });

  it("opens on the table view, keeping the tab filter", () => {
    render(<InstallmentList />);
    // Sortable column headers replace the card layout.
    expect(screen.getByRole("button", { name: /Sort by Purchase/ })).toBeInTheDocument();
    // The active tab is still applied: Laptop is active, Phone is fully paid.
    expect(screen.getByText("Laptop")).toBeInTheDocument();
    expect(screen.queryByText("Phone")).not.toBeInTheDocument();
    // Switching tabs re-filters the table.
    fireEvent.click(screen.getByRole("tab", { name: /Completed/ }));
    expect(screen.getByText("Phone")).toBeInTheDocument();
    expect(screen.queryByText("Laptop")).not.toBeInTheDocument();
  });

  it("opens delete confirmation from a table row", () => {
    render(<InstallmentList />);
    fireEvent.click(menuItem("Actions for Laptop", "Delete"));
    expect(screen.getByText("Delete installment purchase")).toBeInTheDocument();
  });

  it("switches to grid view showing active purchases and monthly totals", () => {
    render(<InstallmentList />);
    fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
    expect(screen.getByText("Monthly total")).toBeInTheDocument();
    // Laptop is active and appears as a row; Phone is fully paid so it's excluded.
    expect(screen.getByText("Laptop")).toBeInTheDocument();
    expect(screen.queryByText("Phone")).not.toBeInTheDocument();
    // June (current month) holds Laptop's pending 500 installment: cell + total.
    expect(screen.getAllByText("R$500.00").length).toBeGreaterThanOrEqual(2);
  });

  it("toggles an installment's paid state from a grid cell", () => {
    render(<InstallmentList />);
    fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
    // Laptop's June installment (t6) is pending, so its cell offers "Mark as paid".
    fireEvent.click(screen.getByLabelText("Laptop 6/12: Mark as paid"));
    expect(update.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: "t6", data: { status: "PAID" } }),
      expect.anything(),
    );
  });

  it("shows the grid empty state when no purchases are active", () => {
    mockUseInstallments.mockReturnValue(useQueryStub([mockPurchases[1]!]) as any);
    render(<InstallmentList />);
    fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
    expect(screen.getByText("No active installment purchases")).toBeInTheDocument();
  });

  it("opens delete confirmation", () => {
    render(<InstallmentList />);
    showCards();
    fireEvent.click(menuItem("Actions for Laptop", "Delete"));
    expect(screen.getByText("Delete installment purchase")).toBeInTheDocument();
  });

  it("shows empty state in completed tab when none completed", () => {
    mockUseInstallments.mockReturnValue(useQueryStub([mockPurchases[0]!]) as any);
    render(<InstallmentList />);
    fireEvent.click(screen.getByRole("tab", { name: /Completed/ }));
    expect(screen.getByText("No completed installment purchases yet")).toBeInTheDocument();
  });

  it("exposes the coachmark anchors (new button, view toggle, first row/card)", () => {
    const { container } = render(<InstallmentList />);
    expect(container.querySelector('[data-tour="installments-new"]')).toBeInTheDocument();
    expect(container.querySelector('[data-tour="installments-view"]')).toBeInTheDocument();
    // Only the first table row carries the anchor in the default view.
    expect(container.querySelectorAll('[data-tour="installments-card"]')).toHaveLength(1);
    // ...and only the first card once the card view takes over.
    showCards();
    expect(container.querySelectorAll('[data-tour="installments-card"]')).toHaveLength(1);
  });

  it("marks a pending installment as paid by updating its transaction", () => {
    render(<InstallmentList />);
    showCards();
    // Expand the Laptop card's timeline; only its pending installment (t6) has a
    // "Mark as paid" toggle — the paid ones show "Mark as unpaid".
    fireEvent.click(screen.getAllByText("Payment timeline")[0]!);
    fireEvent.click(screen.getByLabelText("Mark as paid"));
    expect(update.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: "t6", data: { status: "PAID" } }),
      expect.anything(),
    );
  });

  it("remembers the last view the user picked", () => {
    const first = render(<InstallmentList />);
    fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
    expect(screen.getByText("Monthly total")).toBeInTheDocument();
    first.unmount();

    // A fresh visit reopens on the stored view instead of the table.
    render(<InstallmentList />);
    expect(screen.getByText("Monthly total")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sort by Purchase/ })).not.toBeInTheDocument();
  });

  it("falls back to the table view when the stored value is unusable", () => {
    window.localStorage.setItem("arcula:installments:view", "kanban");
    render(<InstallmentList />);
    expect(screen.getByRole("button", { name: /Sort by Purchase/ })).toBeInTheDocument();
  });

  describe("search", () => {
    const type = (term: string) =>
      fireEvent.change(screen.getByLabelText("Search by purchase or card..."), {
        target: { value: term },
      });

    it("narrows the list to matching purchase titles", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByText("All (2)"));
      expect(screen.getByText("Laptop")).toBeInTheDocument();
      expect(screen.getByText("Phone")).toBeInTheDocument();

      type("lap");

      expect(screen.getByText("Laptop")).toBeInTheDocument();
      expect(screen.queryByText("Phone")).not.toBeInTheDocument();
    });

    it("matches the card a purchase is on", () => {
      vi.mocked(useCreditCards).mockReturnValue({
        data: [{ id: "cc-1", name: "Nubank", color: null }],
      } as any);
      render(<InstallmentList />);
      fireEvent.click(screen.getByText("All (2)"));

      type("nubank");

      // Laptop is the only purchase on cc-1.
      expect(screen.getByText("Laptop")).toBeInTheDocument();
      expect(screen.queryByText("Phone")).not.toBeInTheDocument();
    });

    it("keeps the tab counts honest about what the search leaves", () => {
      render(<InstallmentList />);
      expect(screen.getByText("All (2)")).toBeInTheDocument();

      type("laptop");

      expect(screen.getByText("All (1)")).toBeInTheDocument();
      // Laptop is the only unfinished purchase, so "completed" empties out.
      expect(screen.getByText("Completed (0)")).toBeInTheDocument();
    });

    it("leaves the portfolio summary alone", () => {
      render(<InstallmentList />);
      type("laptop");
      // The "Still to pay" tile still answers what the whole account owes, not
      // what the search happens to show.
      const remaining = screen.getByText("Still to pay").parentElement;
      expect(remaining).toHaveTextContent("R$3500.00");
    });

    it("offers to clear a search that matched nothing, not to create a purchase", () => {
      render(<InstallmentList />);
      type("nothing here");

      expect(screen.getByText('No purchases match "nothing here".')).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "New purchase" })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
      expect(screen.getByText("Laptop")).toBeInTheDocument();
    });

    it("says so in the timeline view too, rather than claiming nothing is active", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
      type("nothing here");
      expect(screen.getByText('No purchases match "nothing here".')).toBeInTheDocument();
      expect(screen.queryByText("No active installments")).not.toBeInTheDocument();
    });

    it("says so in the month view too", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("button", { name: "Month" }));
      type("nothing here");
      expect(screen.getByText('No purchases match "nothing here".')).toBeInTheDocument();
    });

    it("filters the month view to the matching purchase", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("button", { name: "Month" }));
      // June 2026 has a Laptop parcela and a Phone parcela.
      expect(screen.getByText("Laptop")).toBeInTheDocument();
      expect(screen.getByText("Phone")).toBeInTheDocument();

      type("phone");

      expect(screen.getByText("Phone")).toBeInTheDocument();
      expect(screen.queryByText("Laptop")).not.toBeInTheDocument();
    });
  });

  it("can revert a paid installment back to unpaid", () => {
    render(<InstallmentList />);
    showCards();
    fireEvent.click(screen.getAllByText("Payment timeline")[0]!);
    // t1 is PAID → its toggle reverts to PLANNED.
    fireEvent.click(screen.getAllByLabelText("Mark as unpaid")[0]!);
    expect(update.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "PLANNED" } }),
      expect.anything(),
    );
  });

  describe("purchases the user is only considering", () => {
    beforeEach(() => {
      mockUseInstallments.mockReturnValue(useQueryStub([...mockPurchases, plannedPurchase]) as any);
    });

    it("keeps them out of the active tab", () => {
      render(<InstallmentList />);
      expect(screen.queryByText("Sofa")).not.toBeInTheDocument();
    });

    it("gives them their own tab", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("tab", { name: /Planned \(1\)/ }));
      expect(screen.getByText("Sofa")).toBeInTheDocument();
      expect(screen.queryByText("Laptop")).not.toBeInTheDocument();
    });

    it("leaves them out of what the tiles say is owed", () => {
      render(<InstallmentList />);
      // Active plans are still just the Laptop — the Sofa isn't money owed yet.
      expect(screen.getByRole("tab", { name: /Active \(1\)/ })).toBeInTheDocument();
    });

    it("keeps them in the timeline grid but out of its active count", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
      // The Sofa's parcelas are real planned transactions, so the row and the
      // monthly totals keep them — but the header counts only bought purchases,
      // matching the Active tile.
      expect(screen.getByText("Sofa")).toBeInTheDocument();
      expect(screen.getByText(/Active purchases \(1\)/)).toBeInTheDocument();
      expect(screen.getByText(/1 planned, not bought yet/)).toBeInTheDocument();
    });

    it("never offers to mark a planned purchase's parcela as paid from the table", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("tab", { name: /Planned \(1\)/ }));
      expect(screen.getByText("Sofa")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Mark as paid/ })).not.toBeInTheDocument();
    });

    it("never offers to mark a planned purchase's parcela as paid from its card", () => {
      render(<InstallmentList />);
      showCards();
      fireEvent.click(screen.getByRole("tab", { name: /Planned \(1\)/ }));
      fireEvent.click(screen.getByRole("button", { name: /Payment timeline/i }));
      expect(screen.getByText("1/4")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Mark as paid/ })).not.toBeInTheDocument();
    });

    it("never offers to mark a planned purchase's parcela as paid from the grid", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
      expect(screen.queryByLabelText(/^Sofa \d+\/4:/)).not.toBeInTheDocument();
      // The amount still shows in its month.
      expect(screen.getAllByText("R$300.00").length).toBeGreaterThan(0);
    });

    it("offers to confirm one, and says what confirming does", () => {
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("tab", { name: /Planned \(1\)/ }));
      fireEvent.click(screen.getByRole("button", { name: /Confirm purchase: Sofa/ }));
      expect(screen.getByText(/Mark .Sofa. as actually bought/)).toBeInTheDocument();
    });
  });
  describe("the 2x+ toggle", () => {
    const toggle = () => screen.getByRole("button", { name: /Only 2x\+/ });

    it("stays out of the way when nothing is a one-off", () => {
      render(<InstallmentList />);
      expect(screen.queryByRole("button", { name: /Only 2x\+/ })).not.toBeInTheDocument();
    });

    it("says how many purchases are actually split", () => {
      mockUseInstallments.mockReturnValue(useQueryStub([...mockPurchases, singlePurchase]) as any);
      render(<InstallmentList />);
      expect(toggle()).toHaveTextContent("Only 2x+ (2)");
    });

    it("drops the one-off purchases", () => {
      mockUseInstallments.mockReturnValue(useQueryStub([...mockPurchases, singlePurchase]) as any);
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("tab", { name: /All \(3\)/ }));
      expect(screen.getByText("Headphones")).toBeInTheDocument();

      fireEvent.click(toggle());

      expect(screen.queryByText("Headphones")).not.toBeInTheDocument();
      expect(screen.getByText("Laptop")).toBeInTheDocument();
      // The tab counts follow, so no tab promises a purchase it won't show.
      expect(screen.getByRole("tab", { name: /All \(2\)/ })).toBeInTheDocument();
    });

    it("narrows the timeline view too, not just the lists", () => {
      mockUseInstallments.mockReturnValue(useQueryStub([...mockPurchases, singlePurchase]) as any);
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
      expect(screen.getByText("Headphones")).toBeInTheDocument();

      fireEvent.click(toggle());

      expect(screen.queryByText("Headphones")).not.toBeInTheDocument();
    });

    it("offers a way back when it hides everything", () => {
      mockUseInstallments.mockReturnValue(useQueryStub([singlePurchase]) as any);
      render(<InstallmentList />);
      fireEvent.click(toggle());

      expect(
        screen.getByText("No purchase here is split into more than one installment."),
      ).toBeInTheDocument();
      // "No active purchases" would be a lie — the purchase is active, it's filtered.
      expect(screen.queryByText("No active installments")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Show every purchase" }));
      expect(screen.getByText("Headphones")).toBeInTheDocument();
    });

    it("clears the search alongside itself when both came up empty", () => {
      mockUseInstallments.mockReturnValue(useQueryStub([...mockPurchases, singlePurchase]) as any);
      render(<InstallmentList />);
      fireEvent.click(toggle());
      fireEvent.change(screen.getByLabelText("Search by purchase or card..."), {
        target: { value: "headphones" },
      });

      fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

      expect(screen.getByText("Laptop")).toBeInTheDocument();
      expect(toggle()).toHaveAttribute("aria-pressed", "false");
    });
  });

  describe("overdue parcelas", () => {
    const fridge = makeInstallmentPurchase({
      title: "Fridge",
      totalAmount: 1200,
      numInstallments: 3,
      paidCount: 1,
      // Created long ago: the default newest-first order would put it last.
      createdAt: new Date("2020-01-01"),
      transactions: [
        {
          id: "f1",
          title: "1/3",
          date: "2026-04-10",
          amount: 400,
          status: "PAID",
          installmentNumber: 1,
        },
        {
          id: "f2",
          title: "2/3",
          date: "2026-05-10",
          amount: 400,
          status: "OVERDUE",
          installmentNumber: 2,
        },
        {
          id: "f3",
          title: "3/3",
          date: "2026-06-10",
          amount: 400,
          status: "PLANNED",
          installmentNumber: 3,
        },
      ],
    });
    const withLate = () =>
      mockUseInstallments.mockReturnValue(useQueryStub([...mockPurchases, fridge]) as any);

    it("says how many are late and how much, at the top", () => {
      withLate();
      render(<InstallmentList />);
      expect(screen.getByText("1 installment overdue · R$400.00")).toBeInTheDocument();
    });

    it("says nothing when none is late", () => {
      render(<InstallmentList />);
      expect(screen.queryByText(/overdue ·/)).not.toBeInTheDocument();
    });

    it("leads the active tab with the late purchase, with a badge in words", () => {
      withLate();
      render(<InstallmentList />);
      const rows = screen.getAllByRole("rowheader").filter((th) => th.textContent !== "Totals");
      expect(rows[0]).toHaveTextContent("Fridge");
      expect(rows[0]!.closest("tr")).toHaveTextContent("Overdue");
    });

    it("narrows every view to the late purchases on Show, and back", () => {
      withLate();
      render(<InstallmentList />);
      fireEvent.click(screen.getByRole("button", { name: "Show" }));
      expect(screen.getByText("Fridge")).toBeInTheDocument();
      expect(screen.queryByText("Laptop")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Show all" }));
      expect(screen.getByText("Laptop")).toBeInTheDocument();
    });
  });

  it("shows one explanation and one button with no purchase at all, without the views", () => {
    mockUseInstallments.mockReturnValue(useQueryStub([]) as any);
    render(<InstallmentList />);
    expect(screen.getByText("No installment purchases yet")).toBeInTheDocument();
    expect(screen.getByText(/A purchase split into monthly installments/)).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "View" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Search by purchase or card...")).not.toBeInTheDocument();
  });

  it("marks the chosen view as pressed", () => {
    render(<InstallmentList />);
    expect(screen.getByRole("button", { name: "Table" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
    expect(screen.getByRole("button", { name: "Timeline" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Table" })).toHaveAttribute("aria-pressed", "false");
  });

  it("groups the month view by card, with subtotals, and names each parcela by its number", () => {
    vi.mocked(useCreditCards).mockReturnValue({
      data: [{ id: "cc-1", name: "Nubank", color: "#820ad1" }],
    } as any);
    render(<InstallmentList />);
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    // June: Laptop's 6/12 on Nubank, Phone's 4/6 on no card.
    const nubank = screen.getByRole("region", { name: "Nubank" });
    expect(nubank).toHaveTextContent("Laptop");
    expect(nubank).toHaveTextContent("Installment 6/12");
    expect(screen.getByRole("region", { name: "No credit card" })).toHaveTextContent("Phone");
    vi.mocked(useCreditCards).mockReturnValue({ data: [] } as any);
  });
});
