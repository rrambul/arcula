import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { InstallmentTable } from "./installment-table";
import { makeInstallmentPurchase, renderWithUser } from "@/test-utils";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import { useIsMobile } from "@/hooks/use-mobile";

const { update } = vi.hoisted(() => ({ update: { mutate: vi.fn(), isPending: false } }));
vi.mock("@/features/transactions/api/use-transactions", () => ({
  useUpdateTransaction: () => update,
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
  formatDate: (d: Date) => d.toISOString().slice(0, 10),
}));

const laptop = makeInstallmentPurchase({
  id: "p1",
  title: "Laptop",
  createdAt: new Date("2026-01-02T10:00:00.000Z"),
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
}) as unknown as InstallmentPurchaseWithDetails;

const phone = makeInstallmentPurchase({
  id: "p2",
  title: "Phone",
  createdAt: new Date("2026-02-20T10:00:00.000Z"),
  description: null,
  totalAmount: 3000,
  numInstallments: 6,
  firstInstallmentDate: "2026-03-01",
  creditCardId: null,
  paidCount: 6,
  transactions: [1, 2, 3, 4, 5, 6].map((n) => ({
    id: `ph${n}`,
    title: `${n}/6`,
    date: `2026-0${n + 2}-01`,
    amount: 500,
    status: "PAID",
    installmentNumber: n,
  })),
}) as unknown as InstallmentPurchaseWithDetails;

const creditCardMap = new Map([["cc-1", { name: "Nubank", color: "#820ad1" }]]);

/** Opens a menu by its trigger's name and returns the named entry in it. */
async function menuItem(user: UserEvent, trigger: string, label: string) {
  await user.click(screen.getByRole("button", { name: trigger }));
  return screen.getByRole("menuitem", { name: label });
}

function renderTable(
  purchases: InstallmentPurchaseWithDetails[] = [laptop, phone],
  { pinOverdue = false }: { pinOverdue?: boolean } = {},
) {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const onManage = vi.fn();
  const onConfirm = vi.fn();
  const result = renderWithUser(
    <InstallmentTable
      purchases={purchases}
      creditCardMap={creditCardMap}
      onEdit={onEdit}
      onDelete={onDelete}
      onManage={onManage}
      onConfirm={onConfirm}
      pinOverdue={pinOverdue}
    />,
  );
  return { ...result, onEdit, onDelete, onManage, onConfirm };
}

/** Purchase titles in the order they appear as row headers. */
function rowTitles() {
  return screen
    .getAllByRole("rowheader")
    .map((th) => th.textContent)
    .filter((text) => text !== "Totals");
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("InstallmentTable", () => {
  it("renders one row per purchase with amounts, card and progress", () => {
    renderTable();

    expect(screen.getByText("Laptop")).toBeInTheDocument();
    expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
    expect(screen.getByText("Phone")).toBeInTheDocument();
    // Card badge for the linked purchase, em dash for the one without a card.
    expect(screen.getByText("Nubank")).toBeInTheDocument();
    // Totals, per-installment split and progress counters.
    expect(screen.getByText("R$6000.00")).toBeInTheDocument();
    expect(screen.getByText("in 12x of R$500.00")).toBeInTheDocument();
    expect(screen.getByText("5/12")).toBeInTheDocument();
    expect(screen.getByText("6/6")).toBeInTheDocument();
  });

  it("shows the remaining amount for active plans and Completed for finished ones", () => {
    renderTable();
    // The Laptop's remaining amount shows in its row (and again in the footer total).
    expect(screen.getAllByText("R$3500.00").length).toBeGreaterThan(0);
    expect(screen.getByText("Completed")).toBeInTheDocument();
  });

  it("shows the next pending installment date and number", () => {
    renderTable();
    expect(screen.getByText("2026-06-15")).toBeInTheDocument();
    expect(screen.getByText("6/12")).toBeInTheDocument();
  });

  it("flags an overdue next payment", () => {
    const overdue = {
      ...laptop,
      transactions: laptop.transactions.map((tx) =>
        tx.id === "t6" ? { ...tx, status: "OVERDUE" } : tx,
      ),
    };
    renderTable([overdue]);
    // Said in words, not only in red.
    const cell = screen.getByText("2026-06-15").parentElement!;
    expect(cell).toHaveTextContent("Overdue");
  });

  it("puts a purchase with a late parcela first when asked to pin them", () => {
    const overdue = {
      ...laptop,
      transactions: laptop.transactions.map((tx) =>
        tx.id === "t6" ? { ...tx, status: "OVERDUE" } : tx,
      ),
    };
    // Laptop was created first, so newest-first puts it last without the pin.
    renderTable([phone, overdue], { pinOverdue: true });
    expect(rowTitles()[0]).toMatch(/^Laptop/);
  });

  it("shows when each purchase was created", () => {
    renderTable();
    expect(screen.getByText("2026-01-02")).toBeInTheDocument();
    expect(screen.getByText("2026-02-20")).toBeInTheDocument();
  });

  it("flips the creation date to oldest first when its header is clicked", async () => {
    const { user } = renderTable();
    await user.click(screen.getByRole("button", { name: /Sort by Created/ }));
    expect(rowTitles()[0]).toContain("Laptop");
    expect(screen.getByRole("columnheader", { name: /Sort by Created/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );

    await user.click(screen.getByRole("button", { name: /Sort by Created/ }));
    expect(rowTitles()[0]).toContain("Phone");
  });

  it("returns to newest first when the creation date is re-picked from another column", async () => {
    const { user } = renderTable();
    await user.click(screen.getByRole("button", { name: /Sort by Purchase/ }));
    await user.click(screen.getByRole("button", { name: /Sort by Created/ }));
    expect(rowTitles()[0]).toContain("Phone");
    expect(screen.getByRole("columnheader", { name: /Sort by Created/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
  });

  it("shows the estimated completion date", () => {
    renderTable();
    // Laptop: 12 installments from 2026-01-15 → 2026-12-15.
    expect(screen.getByText("2026-12-15")).toBeInTheDocument();
    // Phone: 6 installments from 2026-03-01 → 2026-08-01.
    expect(screen.getByText("2026-08-01")).toBeInTheDocument();
  });

  it("totals the columns in the footer, counting only active plans as monthly commitment", () => {
    renderTable();
    const footer = screen.getByRole("row", { name: /Totals/ });
    // Totals: 6000 + 3000 = 9000; monthly = only the active Laptop's 500; remaining = 3500.
    expect(footer).toHaveTextContent("R$9000.00");
    expect(footer).toHaveTextContent("R$500.00/mo");
    expect(footer).toHaveTextContent("R$3500.00");
  });

  it("hides the totals row for a single purchase", () => {
    renderTable([laptop]);
    expect(screen.queryByText("Totals")).not.toBeInTheDocument();
  });

  it("sorts by creation date, newest first, by default", () => {
    renderTable();
    // Phone was created in February, Laptop in January.
    expect(rowTitles()[0]).toContain("Phone");
    expect(screen.getByRole("columnheader", { name: /Sort by Created/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
  });

  it("sorts by the estimated completion date, soonest first", async () => {
    const { user } = renderTable();
    await user.click(screen.getByRole("button", { name: /Sort by Est. completion/ }));
    // Phone finishes in August, Laptop in December.
    expect(rowTitles()[0]).toContain("Phone");
    await user.click(screen.getByRole("button", { name: /Sort by Est. completion/ }));
    expect(rowTitles()[0]).toContain("Laptop");
  });

  it("sorts by a column and flips direction when the same header is clicked again", async () => {
    const { user } = renderTable();
    const totalHeader = screen.getByRole("button", { name: /Sort by Total/ });

    // Numeric columns start highest-first.
    await user.click(totalHeader);
    expect(rowTitles()[0]).toContain("Laptop");
    expect(screen.getByRole("columnheader", { name: /Total/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    await user.click(totalHeader);
    expect(rowTitles()[0]).toContain("Phone");
    expect(screen.getByRole("columnheader", { name: /Total/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  });

  it("sorts text columns ascending on first click", async () => {
    const { user } = renderTable();
    await user.click(screen.getByRole("button", { name: /Sort by Purchase/ }));
    expect(rowTitles()[0]).toContain("Laptop");
    await user.click(screen.getByRole("button", { name: /Sort by Purchase/ }));
    expect(rowTitles()[0]).toContain("Phone");
  });

  it("sorts by the remaining, progress, card and per-installment columns", async () => {
    const { user } = renderTable();

    // Remaining: Laptop still owes 3500, Phone owes nothing.
    await user.click(screen.getByRole("button", { name: /Sort by Remaining/ }));
    expect(rowTitles()[0]).toContain("Laptop");

    // Progress: Phone is 100% paid.
    await user.click(screen.getByRole("button", { name: /Sort by Progress/ }));
    expect(rowTitles()[0]).toContain("Phone");

    // Card ascending: Phone has no card, so its empty name sorts first.
    await user.click(screen.getByRole("button", { name: /Sort by Card/ }));
    expect(rowTitles()[0]).toContain("Phone");

    // Per installment: both are 500, so the title breaks the tie.
    await user.click(screen.getByRole("button", { name: /Sort by Per installment/ }));
    expect(rowTitles()[0]).toContain("Laptop");
  });

  it("keeps finished plans last when sorting by next payment", async () => {
    const { user } = renderTable();
    await user.click(screen.getByRole("button", { name: /Sort by Next payment/ }));
    expect(rowTitles()[0]).toContain("Laptop");
  });

  it("marks the next installment as paid from its row", async () => {
    const { user } = renderTable();
    await user.click(screen.getByRole("button", { name: "Laptop 6/12: Mark as paid" }));
    expect(update.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: "t6", data: { status: "PAID" } }),
      expect.anything(),
    );
  });

  it("calls the edit and delete handlers for the right purchase", async () => {
    const { user, onEdit, onDelete } = renderTable();
    await user.click(await menuItem(user, "Actions for Laptop", "Edit"));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "p1" }));
    await user.click(await menuItem(user, "Actions for Phone", "Delete"));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: "p2" }));
  });

  it("stacks each purchase on a phone instead of ten columns, with its actions in reach", async () => {
    vi.mocked(useIsMobile).mockReturnValue(true);
    const { user, onEdit } = renderTable();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Nubank · 12x R$500.00 · 5/12")).toBeInTheDocument();
    await user.click(await menuItem(user, "Actions for Laptop", "Edit"));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "p1" }));
    vi.mocked(useIsMobile).mockReturnValue(false);
  });
});
