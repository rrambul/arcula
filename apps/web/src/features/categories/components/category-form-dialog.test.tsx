import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { CategoryFormDialog } from "./category-form-dialog";
import { makeCategory, renderWithUser } from "@/test-utils";
import { CategoryType } from "@arcula/shared-types";

const { create, update } = vi.hoisted(() => ({
  create: { mutate: vi.fn((_vars, opts) => opts?.onSuccess?.()), isPending: false },
  update: { mutate: vi.fn((_vars, opts) => opts?.onSuccess?.()), isPending: false },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const { usage } = vi.hoisted(() => ({
  usage: { data: undefined as Map<string, number> | undefined },
}));

vi.mock("../api/use-categories", () => ({
  useCreateCategory: () => create,
  useUpdateCategory: () => update,
  useCategoryUsage: () => usage,
}));

import { toast } from "sonner";

describe("CategoryFormDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usage.data = undefined;
  });

  it("renders the create title with an empty form", () => {
    render(<CategoryFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("New category")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
  });

  it("prefills the form when editing an existing category", () => {
    render(
      <CategoryFormDialog open onOpenChange={vi.fn()} category={makeCategory({ name: "Food" })} />,
    );
    expect(screen.getByText("Edit category")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Food");
    expect(screen.getByRole("button", { name: "Update" })).toBeInTheDocument();
  });

  it("blocks submit and flags the name when it is empty", async () => {
    const { user } = renderWithUser(<CategoryFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel without submitting", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(<CategoryFormDialog open onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(create.mutate).not.toHaveBeenCalled();
  });

  describe("submit payload and success path", () => {
    // The hex text field and the native swatch both answer to the "Color" label,
    // so address the text field by its placeholder to stay unambiguous.
    const hexField = () => screen.getByPlaceholderText("#6366f1");

    it("sends name, type, icon and color as one create payload", async () => {
      const { user } = renderWithUser(<CategoryFormDialog open onOpenChange={vi.fn()} />);

      await user.type(screen.getByLabelText("Name"), "Groceries");
      await user.selectOptions(screen.getByLabelText("Type"), "RECEIVABLE");
      await user.click(screen.getByLabelText("Icon"));
      await user.click(screen.getByRole("button", { name: "🛒" }));
      await user.clear(hexField());
      await user.type(hexField(), "#22c55e");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(create.mutate).toHaveBeenCalled());
      expect(create.mutate.mock.calls[0]![0]).toEqual({
        name: "Groceries",
        type: "RECEIVABLE",
        icon: "🛒",
        color: "#22c55e",
      });
    });

    it("toasts and closes the dialog once the create succeeds", async () => {
      const onOpenChange = vi.fn();
      const { user } = renderWithUser(<CategoryFormDialog open onOpenChange={onOpenChange} />);

      await user.type(screen.getByLabelText("Name"), "Groceries");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Category created"));
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(update.mutate).not.toHaveBeenCalled();
    });

    it("edits through the update mutation as { id, data }, never the create one", async () => {
      const onOpenChange = vi.fn();
      const category = makeCategory({
        id: "cat-7",
        name: "Food",
        icon: "utensils",
        color: "#ff6b6b",
      });
      const { user } = renderWithUser(
        <CategoryFormDialog open onOpenChange={onOpenChange} category={category} />,
      );

      await user.clear(screen.getByLabelText("Name"));
      await user.type(screen.getByLabelText("Name"), "Dining out");
      await user.click(screen.getByRole("button", { name: "Update" }));

      await waitFor(() => expect(update.mutate).toHaveBeenCalled());
      expect(update.mutate.mock.calls[0]![0]).toEqual({
        id: "cat-7",
        // the legacy Lucide name is resolved to its emoji before it goes back out
        data: { name: "Dining out", type: "EXPENSE", icon: "🍔", color: "#ff6b6b" },
      });
      expect(toast.success).toHaveBeenCalledWith("Category updated");
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(create.mutate).not.toHaveBeenCalled();
    });

    it("refuses a hex colour that is not six digits and keeps the dialog open", async () => {
      const onOpenChange = vi.fn();
      const { user } = renderWithUser(<CategoryFormDialog open onOpenChange={onOpenChange} />);

      await user.type(screen.getByLabelText("Name"), "Groceries");
      await user.clear(hexField());
      await user.type(hexField(), "#12345");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(screen.getByText("Use a color like #RRGGBB")).toBeInTheDocument());
      expect(create.mutate).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });

  describe("usage, type changes and system categories", () => {
    it("says how many transactions use the category being edited", () => {
      usage.data = new Map([["cat-1", 23]]);
      render(
        <CategoryFormDialog
          open
          onOpenChange={vi.fn()}
          category={makeCategory({ id: "cat-1", name: "Moradia" })}
        />,
      );
      expect(screen.getByText("23 transactions use this category")).toBeInTheDocument();
    });

    it("warns that a used category's transactions keep their type and that it leaves its budget", async () => {
      usage.data = new Map([["cat-1", 3]]);
      const { user } = renderWithUser(
        <CategoryFormDialog
          open
          onOpenChange={vi.fn()}
          category={makeCategory({ id: "cat-1", name: "Moradia", type: CategoryType.EXPENSE })}
          budgetName="Essenciais"
        />,
      );
      await user.selectOptions(screen.getByLabelText("Type"), "RECEIVABLE");
      expect(
        screen.getByText(
          "Changing the type does not change the transactions that already use this category.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByText("As income, it leaves the “Essenciais” budget.")).toBeInTheDocument();
    });

    it("keeps a system category's name and type fixed, with the reason", () => {
      render(
        <CategoryFormDialog
          open
          onOpenChange={vi.fn()}
          category={makeCategory({ name: "Investimentos", type: CategoryType.EXPENSE })}
        />,
      );
      expect(screen.getByLabelText("Name")).toHaveAttribute("readonly");
      expect(screen.queryByLabelText("Type")).not.toBeInTheDocument();
      expect(screen.getByText(/Its name and type stay fixed/)).toBeInTheDocument();
    });

    it("translates the name error instead of showing the validator's key", async () => {
      const { user } = renderWithUser(<CategoryFormDialog open onOpenChange={vi.fn()} />);
      await user.click(screen.getByRole("button", { name: "Create" }));
      await waitFor(() => expect(screen.getByText("Enter a name")).toBeInTheDocument());
    });
  });
});
