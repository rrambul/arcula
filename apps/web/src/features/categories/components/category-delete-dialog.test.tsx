import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { CategoryType } from "@arcula/shared-types";
import { makeCategory, renderWithUser } from "@/test-utils";
import { ApiError } from "@/lib/api-error";
import { CategoryDeleteDialog } from "./category-delete-dialog";

const { del, usage } = vi.hoisted(() => ({
  del: { mutate: vi.fn(), isPending: false },
  usage: { data: new Map<string, number>(), isPending: false, refetch: vi.fn() },
}));

vi.mock("../api/use-categories", () => ({
  useDeleteCategory: () => del,
  useCategoryUsage: () => usage,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const rent = makeCategory({ id: "rent", name: "Moradia", type: CategoryType.EXPENSE });
const home = makeCategory({ id: "home", name: "Casa", type: CategoryType.EXPENSE });
const salary = makeCategory({ id: "sal", name: "Salário", type: CategoryType.RECEIVABLE });
const all = [rent, home, salary];

beforeEach(() => {
  vi.clearAllMocks();
  usage.data = new Map();
  del.mutate.mockImplementation((_vars, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.());
});

describe("CategoryDeleteDialog", () => {
  it("deletes an unused category after a plain confirm", async () => {
    const onClose = vi.fn();
    const { user } = renderWithUser(
      <CategoryDeleteDialog target={rent} categories={all} onClose={onClose} />,
    );
    expect(screen.getByText("Delete “Moradia”? No transaction uses this category.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(del.mutate).toHaveBeenCalledWith({ id: "rent", moveTo: undefined }, expect.any(Object));
    expect(toast.success).toHaveBeenCalledWith("Category deleted");
    expect(onClose).toHaveBeenCalled();
  });

  it("says how many transactions use it and asks where they move, same type only", async () => {
    usage.data = new Map([["rent", 23]]);
    const { user } = renderWithUser(
      <CategoryDeleteDialog target={rent} categories={all} onClose={vi.fn()} />,
    );
    expect(screen.getByText(/“Moradia” has 23 transactions/)).toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Move and delete" });
    expect(confirm).toBeDisabled();

    const select = screen.getByLabelText("Move the transactions to");
    expect(screen.queryByRole("option", { name: "Salário" })).not.toBeInTheDocument();
    await user.selectOptions(select, "home");
    await user.click(confirm);

    expect(del.mutate).toHaveBeenCalledWith({ id: "rent", moveTo: "home" }, expect.any(Object));
    expect(toast.success).toHaveBeenCalledWith(
      "Category deleted. 23 transactions moved to “Casa”.",
    );
  });

  it("says to create another category when none can take the transactions", () => {
    usage.data = new Map([["sal", 2]]);
    render(<CategoryDeleteDialog target={salary} categories={all} onClose={vi.fn()} />);
    expect(
      screen.getByText("Create another category of the same type to take these transactions."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move and delete" })).toBeDisabled();
  });

  it("stays open with the next step when transactions arrived since it opened", async () => {
    del.mutate.mockImplementation((_vars, opts?: { onError?: (e: Error) => void }) =>
      opts?.onError?.(new ApiError("Category is in use", 409, "req-1")),
    );
    const onClose = vi.fn();
    const { user } = renderWithUser(
      <CategoryDeleteDialog target={rent} categories={all} onClose={onClose} />,
    );
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This category now has transactions. Choose where to move them.",
    );
    expect(usage.refetch).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("notes that the app recreates an automatic category", () => {
    const system = makeCategory({ id: "inv", name: "Investimentos", type: CategoryType.EXPENSE });
    render(<CategoryDeleteDialog target={system} categories={[system]} onClose={vi.fn()} />);
    expect(
      screen.getByText("Arcula creates this category again with the next automatic entry."),
    ).toBeInTheDocument();
  });
});
