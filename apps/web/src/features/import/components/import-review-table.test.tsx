import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ImportReviewTable, type EditableRow } from "./import-review-table";
import { makeCategory } from "@/test-utils";
import { TransactionType, CategoryType } from "@arcula/shared-types";
import { useIsMobile } from "@/hooks/use-mobile";

const categories = [
  makeCategory({ id: "c1", name: "Groceries", type: CategoryType.EXPENSE }),
  makeCategory({ id: "c2", name: "Salary", type: CategoryType.RECEIVABLE }),
];

function makeRow(over: Partial<EditableRow> = {}): EditableRow {
  return {
    id: "0",
    date: "2026-06-01",
    title: "NETSHOES",
    description: null,
    amount: 50,
    type: TransactionType.EXPENSE,
    suggestedCategoryId: "c1",
    suggestedCategoryName: "Groceries",
    installment: { number: 3, total: 10 },
    duplicate: false,
    include: true,
    categoryId: "c1",
    expand: false,
    ...over,
  };
}

describe("ImportReviewTable", () => {
  const handlers = {
    onToggle: vi.fn(),
    onToggleAll: vi.fn(),
    onCategoryChange: vi.fn(),
    onApplyToSimilar: vi.fn(),
    onTypeChange: vi.fn(),
    onExpandChange: vi.fn(),
  };
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useIsMobile).mockReturnValue(false);
  });

  it("renders the row, its installment badge and only same-type categories", () => {
    render(<ImportReviewTable rows={[makeRow()]} categories={categories} {...handlers} />);

    expect(screen.getByText("NETSHOES")).toBeInTheDocument();
    expect(screen.getByText("3/10")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Groceries" })).toBeInTheDocument();
    // Salary is RECEIVABLE — not offered for an expense row
    expect(screen.queryByRole("option", { name: "Salary" })).not.toBeInTheDocument();
  });

  it("shows the date as day and short month in the UI's language", () => {
    render(<ImportReviewTable rows={[makeRow()]} categories={categories} {...handlers} />);
    expect(screen.getByText("Jun 01")).toBeInTheDocument();
  });

  it("adds the year when the rows cross one", () => {
    render(
      <ImportReviewTable
        rows={[makeRow({ date: "2025-12-30" }), makeRow({ id: "1", date: "2026-01-02" })]}
        categories={categories}
        {...handlers}
      />,
    );
    expect(screen.getByText("Dec 30, 2025")).toBeInTheDocument();
  });

  it("shows a badge for duplicate rows", () => {
    render(
      <ImportReviewTable
        rows={[makeRow({ duplicate: true })]}
        categories={categories}
        {...handlers}
      />,
    );
    expect(screen.getByText("Possible duplicate")).toBeInTheDocument();
  });

  it("names each row's controls after the row", () => {
    render(<ImportReviewTable rows={[makeRow()]} categories={categories} {...handlers} />);
    expect(screen.getByLabelText("Include NETSHOES")).toBeInTheDocument();
    expect(screen.getByLabelText("Type for NETSHOES")).toBeInTheDocument();
    expect(screen.getByLabelText("Category for NETSHOES")).toBeInTheDocument();
  });

  it("calls onToggle when the include checkbox is clicked", async () => {
    const user = userEvent.setup();
    render(<ImportReviewTable rows={[makeRow()]} categories={categories} {...handlers} />);
    await user.click(screen.getByLabelText("Include NETSHOES"));
    expect(handlers.onToggle).toHaveBeenCalledWith("0", false);
  });

  it("includes every row from the header, showing 'some' when only part are in", async () => {
    const user = userEvent.setup();
    render(
      <ImportReviewTable
        rows={[makeRow(), makeRow({ id: "1", include: false })]}
        categories={categories}
        {...handlers}
      />,
    );
    const all = screen.getByLabelText<HTMLInputElement>("Include all rows");
    expect(all.checked).toBe(false);
    expect(all.indeterminate).toBe(true);
    await user.click(all);
    expect(handlers.onToggleAll).toHaveBeenCalledWith(true);
  });

  it("calls onCategoryChange when a category is selected", async () => {
    const user = userEvent.setup();
    render(
      <ImportReviewTable
        rows={[makeRow({ categoryId: "" })]}
        categories={categories}
        {...handlers}
      />,
    );
    await user.selectOptions(screen.getByLabelText("Category for NETSHOES"), "c1");
    expect(handlers.onCategoryChange).toHaveBeenCalledWith("0", "c1");
  });

  it("marks an included row with no category invalid, in words", () => {
    render(
      <ImportReviewTable
        rows={[makeRow({ categoryId: "" })]}
        categories={categories}
        {...handlers}
      />,
    );
    const select = screen.getByLabelText("Category for NETSHOES");
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAccessibleDescription("No category");
  });

  it("does not flag a row left out of the import", () => {
    render(
      <ImportReviewTable
        rows={[makeRow({ categoryId: "", include: false })]}
        categories={categories}
        {...handlers}
      />,
    );
    expect(screen.getByLabelText("Category for NETSHOES")).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText("No category")).not.toBeInTheDocument();
  });

  it("offers to give a row's category to the rows like it", async () => {
    const user = userEvent.setup();
    render(
      <ImportReviewTable
        rows={[
          makeRow({ title: "UBER *TRIP 1" }),
          makeRow({ id: "1", title: "UBER *TRIP 2", categoryId: "" }),
          makeRow({ id: "2", title: "UBER *TRIP 3", categoryId: "" }),
        ]}
        categories={categories}
        {...handlers}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Apply to 2 matching rows" }));
    expect(handlers.onApplyToSimilar).toHaveBeenCalledWith("0");
  });

  it("offers an editable expense/income type and calls onTypeChange", async () => {
    const user = userEvent.setup();
    render(<ImportReviewTable rows={[makeRow()]} categories={categories} {...handlers} />);
    expect(screen.getByRole("option", { name: "Expense" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Income" })).toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText("Type for NETSHOES"),
      TransactionType.RECEIVABLE,
    );
    expect(handlers.onTypeChange).toHaveBeenCalledWith("0", TransactionType.RECEIVABLE);
  });

  it("calls onExpandChange when expanding an installment", async () => {
    const user = userEvent.setup();
    render(<ImportReviewTable rows={[makeRow()]} categories={categories} {...handlers} />);
    await user.click(screen.getByLabelText("Create the full installment plan"));
    expect(handlers.onExpandChange).toHaveBeenCalledWith("0", true);
  });

  it("renders one card per row on a phone, with the same named controls", async () => {
    const user = userEvent.setup();
    vi.mocked(useIsMobile).mockReturnValue(true);
    render(
      <ImportReviewTable
        rows={[makeRow(), makeRow({ id: "1", title: "PADARIA" })]}
        categories={categories}
        {...handlers}
      />,
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[1]!).getByLabelText("Category for PADARIA")).toBeInTheDocument();
    await user.click(screen.getByLabelText("Include all rows"));
    expect(handlers.onToggleAll).toHaveBeenCalledWith(false);
  });
});
