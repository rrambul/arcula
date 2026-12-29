import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecurrenceFrequency, TransactionStatus, TransactionType } from "@arcula/shared-types";
import type { Category, Transaction } from "@arcula/shared-types";
import { TransactionTable } from "./transaction-table";
import { makeCategory, makeTransaction } from "@/test-utils";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
  formatDate: (d: Date) => d.toISOString().slice(0, 10),
}));

const STATUS_LABEL: Record<TransactionStatus, string> = {
  [TransactionStatus.PLANNED]: "Planned",
  [TransactionStatus.PAID]: "Paid",
  [TransactionStatus.RECEIVED]: "Received",
  [TransactionStatus.OVERDUE]: "Overdue",
};

const STATUS_VARIANT = {
  [TransactionStatus.PLANNED]: "secondary",
  [TransactionStatus.PAID]: "success",
  [TransactionStatus.RECEIVED]: "success",
  [TransactionStatus.OVERDUE]: "destructive",
} as const;

const categoryMap = new Map<string, Category>([
  ["cat-1", makeCategory({ id: "cat-1", name: "Food", color: "#ff0000" })],
  ["cat-2", makeCategory({ id: "cat-2", name: "Rent", color: null })],
]);

const groceries = makeTransaction({
  id: "tx-1",
  title: "Groceries",
  amount: 150,
  date: "2026-06-12",
  categoryId: "cat-1",
  status: TransactionStatus.PAID,
  tags: ["market"],
});

const rent = makeTransaction({
  id: "tx-2",
  title: "Apartment rent",
  amount: 2200,
  date: "2026-06-05",
  categoryId: "cat-2",
  status: TransactionStatus.PLANNED,
  creditCardId: "card-1",
  creditCardName: "Nubank",
  recurringGroupId: "rec-1",
  recurrenceFrequency: RecurrenceFrequency.MONTHLY,
});

function renderTable(transactions: Transaction[] = [groceries, rent], pendingId?: string) {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const onMarkDone = vi.fn();
  const result = render(
    <TransactionTable
      transactions={transactions}
      categoryMap={categoryMap}
      statusLabel={STATUS_LABEL}
      statusVariant={STATUS_VARIANT}
      pendingId={pendingId}
      onEdit={onEdit}
      onDelete={onDelete}
      onMarkDone={onMarkDone}
    />,
  );
  return { ...result, onEdit, onDelete, onMarkDone };
}

/** Transaction titles in the order they appear as row headers. */
function rowTitles() {
  return screen
    .getAllByRole("rowheader")
    .map((th) => th.textContent)
    .filter((text) => !text.startsWith("Total"));
}

beforeEach(() => {
  vi.clearAllMocks();
});

type RowActionUser = ReturnType<typeof userEvent.setup>;

/** Edit and delete live in each row's "⋯" menu. */
async function chooseRowAction(user: RowActionUser, title: string, action: "Edit" | "Delete") {
  await user.click(screen.getByRole("button", { name: `More actions for ${title}` }));
  await user.click(screen.getByRole("menuitem", { name: `${action}: ${title}` }));
}

describe("TransactionTable", () => {
  it("renders a row per transaction with date, category, card and status", () => {
    renderTable();

    expect(screen.getByText("Groceries")).toBeInTheDocument();
    // Day and month only: the month is already on screen.
    expect(screen.getByText("Jun 12")).toBeInTheDocument();
    expect(screen.getByText("Food")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();

    expect(screen.getByText("Apartment rent")).toBeInTheDocument();
    expect(screen.getByText("Nubank")).toBeInTheDocument();
    expect(screen.getByText("Planned")).toBeInTheDocument();
    // Tags ride along with the title.
    expect(screen.getByText("market")).toBeInTheDocument();
  });

  it("shows expenses in ink with a minus sign, never red", () => {
    renderTable();
    expect(screen.getByText("\u2212R$150.00")).not.toHaveClass("text-negative");
    expect(screen.getByText("\u2212R$2200.00")).toBeInTheDocument();
  });

  it("marks an overdue amount red", () => {
    renderTable([{ ...groceries, status: TransactionStatus.OVERDUE }]);
    expect(screen.getByText("\u2212R$150.00")).toHaveClass("text-negative");
  });

  it("shows received income green, with a plus sign", () => {
    const salary = makeTransaction({
      id: "tx-3",
      title: "Salary",
      type: TransactionType.RECEIVABLE,
      status: TransactionStatus.RECEIVED,
      amount: 5000,
      categoryId: "cat-1",
    });
    renderTable([salary]);
    expect(screen.getByText("+R$5000.00")).toHaveClass("text-series-income");
  });

  it("marks a recurring transaction with its frequency", () => {
    renderTable();
    expect(screen.getByText("Monthly")).toBeInTheDocument();
  });

  it("falls back to the uncategorized label for an unknown category", () => {
    renderTable([makeTransaction({ id: "tx-4", title: "Mystery", categoryId: "gone" })]);
    expect(screen.getByText("Uncategorized")).toBeInTheDocument();
  });

  it("hides the card column when no transaction has a card", () => {
    renderTable([groceries]);
    expect(screen.queryByRole("columnheader", { name: /Card/ })).not.toBeInTheDocument();
  });

  it("totals the listed transactions in the footer", () => {
    renderTable();
    const footer = screen.getByRole("row", { name: /Total \(2\)/ });
    expect(footer).toHaveTextContent("R$2350.00");
    expect(footer).not.toHaveTextContent("-R$");
  });

  it("hides the footer for a single transaction", () => {
    renderTable([groceries]);
    expect(screen.queryByText(/^Total/)).not.toBeInTheDocument();
  });

  it("sorts by date ascending by default", () => {
    renderTable();
    // Rent is the 5th, groceries the 12th.
    expect(rowTitles()[0]).toContain("Apartment rent");
  });

  it("sorts by amount highest-first, then flips on a second click", async () => {
    const user = userEvent.setup();
    renderTable();
    const amountHeader = screen.getByRole("button", { name: /Sort by Amount/ });

    await user.click(amountHeader);
    expect(rowTitles()[0]).toContain("Apartment rent");
    expect(screen.getByRole("columnheader", { name: /Sort by Amount/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    await user.click(amountHeader);
    expect(rowTitles()[0]).toContain("Groceries");
    expect(screen.getByRole("columnheader", { name: /Sort by Amount/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  });

  it("sorts by title, category and card", async () => {
    const user = userEvent.setup();
    renderTable();

    await user.click(screen.getByRole("button", { name: /Sort by Title/ }));
    expect(rowTitles()[0]).toContain("Apartment rent");

    await user.click(screen.getByRole("button", { name: /Sort by Category/ }));
    expect(rowTitles()[0]).toContain("Groceries");

    // Card ascending: the transaction without a card sorts first.
    await user.click(screen.getByRole("button", { name: /Sort by Card/ }));
    expect(rowTitles()[0]).toContain("Groceries");
  });

  it("sorts unfinished transactions first when sorting by status", async () => {
    const user = userEvent.setup();
    renderTable();
    await user.click(screen.getByRole("button", { name: /Sort by Status/ }));
    // Planned outranks paid.
    expect(rowTitles()[0]).toContain("Apartment rent");
  });

  it("offers mark-as-done only for planned or overdue rows", async () => {
    const user = userEvent.setup();
    const { onMarkDone } = renderTable();
    expect(screen.queryByLabelText(/Mark as paid: Groceries/)).not.toBeInTheDocument();
    await user.click(screen.getByLabelText("Mark as paid: Apartment rent"));
    expect(onMarkDone).toHaveBeenCalledWith(expect.objectContaining({ id: "tx-2" }));
  });

  it("waits only on the row whose request is in flight", () => {
    renderTable([rent, { ...rent, id: "tx-9", title: "Gym" }], "tx-2");
    expect(screen.getByLabelText("Mark as paid: Apartment rent")).toBeDisabled();
    expect(screen.getByLabelText("Mark as paid: Gym")).toBeEnabled();
  });

  it("tags a planned purchase's parcela and links it to Installments", () => {
    renderTable([
      makeTransaction({
        id: "tx-6",
        title: "Bike (1/6)",
        installmentPurchaseId: "ip-1",
        installmentIsPlanned: true,
        status: TransactionStatus.PLANNED,
      }),
    ]);
    expect(screen.getByText("Planned purchase")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bike (1/6): open in Installments" })).toHaveAttribute(
      "href",
      "/installments",
    );
    expect(screen.queryByLabelText(/Mark as paid: Bike/)).not.toBeInTheDocument();
  });

  it("uses the received wording for planned income", () => {
    const salary = makeTransaction({
      id: "tx-5",
      title: "Freelance",
      type: TransactionType.RECEIVABLE,
      status: TransactionStatus.PLANNED,
      amount: 900,
    });
    renderTable([salary]);
    expect(screen.getByLabelText("Mark as received: Freelance")).toBeInTheDocument();
  });

  it("calls the edit and delete handlers for the right row", async () => {
    const user = userEvent.setup();
    const { onEdit, onDelete } = renderTable();
    await chooseRowAction(user, "Groceries", "Edit");
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "tx-1" }));
    await chooseRowAction(user, "Apartment rent", "Delete");
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: "tx-2" }));
  });

  it("replaces edit with a link to the source on a row an investment wrote, and keeps delete", async () => {
    const user = userEvent.setup();
    const aporte = makeTransaction({
      id: "tx-6",
      title: "Tesouro Selic",
      amount: 500,
      categoryId: "cat-1",
      status: TransactionStatus.PLANNED,
      investmentId: "inv-1",
    });
    renderTable([aporte]);
    expect(
      screen.getByRole("link", { name: "Open in Investments: Tesouro Selic" }),
    ).toHaveAttribute("href", "/investments");
    // Marking it paid stays, as on any planned row.
    expect(screen.getByLabelText("Mark as paid: Tesouro Selic")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "More actions for Tesouro Selic" }));
    expect(screen.queryByRole("menuitem", { name: "Edit: Tesouro Selic" })).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete: Tesouro Selic" })).toBeInTheDocument();
  });
});
