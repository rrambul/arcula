import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { BudgetGroupFormDialog } from "./budget-group-form-dialog";
import { BudgetGroupSource } from "@arcula/shared-types";
import type { BudgetGroup } from "@arcula/shared-types";
import { renderWithUser } from "@/test-utils";

// Both stubs run the caller's onSuccess so the toast/close half of onSubmit
// actually executes instead of being stranded behind a no-op mutate.
const { create, update } = vi.hoisted(() => ({
  create: { mutate: vi.fn((_vars, opts) => opts?.onSuccess?.()), isPending: false },
  update: { mutate: vi.fn((_vars, opts) => opts?.onSuccess?.()), isPending: false },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("../api/use-budget-groups", () => ({
  useCreateBudgetGroup: () => create,
  useUpdateBudgetGroup: () => update,
}));

import { toast } from "sonner";

const group = {
  id: "bg-1",
  name: "Fixed Costs",
  icon: null,
  color: "#6366f1",
  monthlyTarget: 1000,
  incomePct: null,
  stretchTarget: null,
  sourceType: BudgetGroupSource.CATEGORIES,
} as BudgetGroup;

const investing = {
  ...group,
  id: "bg-2",
  name: "Investing",
  monthlyTarget: 3000,
  incomePct: 20,
  stretchTarget: 2000,
  sourceType: BudgetGroupSource.INVESTMENTS,
} as BudgetGroup;

describe("BudgetGroupFormDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the create title with an empty form", () => {
    render(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("New budget")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
  });

  it("prefills the form when editing an existing budget", () => {
    render(<BudgetGroupFormDialog open onOpenChange={vi.fn()} budgetGroup={group} />);
    expect(screen.getByText("Edit budget")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Fixed Costs");
    expect(screen.getByRole("button", { name: "Update" })).toBeInTheDocument();
  });

  it("blocks submit and flags the name when it is empty", async () => {
    const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel without submitting", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("submits a new budget", async () => {
    const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Name"), "Lifestyle");
    await user.type(screen.getByLabelText(/target/i), "4000");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    const [payload] = create.mutate.mock.calls[0]!;
    expect(payload).toMatchObject({ name: "Lifestyle", monthlyTarget: 4000 });
  });

  it("submits an edit to an existing budget", async () => {
    const { user } = renderWithUser(
      <BudgetGroupFormDialog open onOpenChange={vi.fn()} budgetGroup={group} />,
    );
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Renamed");
    await user.click(screen.getByRole("button", { name: "Update" }));
    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
  });

  describe("submit payload and success path", () => {
    // The hex text field and the native swatch both answer to the "Color" label,
    // so address the text field by its placeholder to stay unambiguous.
    const hexField = () => screen.getByPlaceholderText("#6366f1");

    it("sends name, source, target, icon and colour as one create payload", async () => {
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);

      await user.type(screen.getByLabelText("Name"), "Lifestyle");
      await user.selectOptions(
        screen.getByLabelText("What this budget tracks"),
        BudgetGroupSource.INVESTMENTS,
      );
      await user.type(screen.getByLabelText("Default monthly target"), "4000.5");
      await user.click(screen.getByLabelText("Icon (emoji)"));
      await user.click(screen.getByRole("button", { name: "📈" }));
      await user.clear(hexField());
      await user.type(hexField(), "#22c55e");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(create.mutate).toHaveBeenCalled());
      expect(create.mutate.mock.calls[0]![0]).toEqual({
        name: "Lifestyle",
        icon: "📈",
        color: "#22c55e",
        monthlyTarget: 4000.5,
        sourceType: BudgetGroupSource.INVESTMENTS,
        incomePct: null,
        stretchTarget: null,
      });
    });

    it("toasts and closes the dialog once the create succeeds", async () => {
      const onOpenChange = vi.fn();
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={onOpenChange} />);

      await user.type(screen.getByLabelText("Name"), "Lifestyle");
      await user.type(screen.getByLabelText("Default monthly target"), "4000");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Budget created"));
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(update.mutate).not.toHaveBeenCalled();
    });

    it("edits through the update mutation as { id, data }, never the create one", async () => {
      const onOpenChange = vi.fn();
      const { user } = renderWithUser(
        <BudgetGroupFormDialog open onOpenChange={onOpenChange} budgetGroup={group} />,
      );

      await user.clear(screen.getByLabelText("Name"));
      await user.type(screen.getByLabelText("Name"), "Renamed");
      await user.click(screen.getByRole("button", { name: "Update" }));

      await waitFor(() => expect(update.mutate).toHaveBeenCalled());
      expect(update.mutate.mock.calls[0]![0]).toEqual({
        id: "bg-1",
        data: {
          name: "Renamed",
          icon: null,
          color: "#6366f1",
          monthlyTarget: 1000,
          sourceType: BudgetGroupSource.CATEGORIES,
          incomePct: null,
          stretchTarget: null,
        },
      });
      expect(toast.success).toHaveBeenCalledWith("Budget updated");
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(create.mutate).not.toHaveBeenCalled();
    });

    it("refuses a zero monthly target and keeps the dialog open", async () => {
      const onOpenChange = vi.fn();
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={onOpenChange} />);

      await user.type(screen.getByLabelText("Name"), "Lifestyle");
      await user.type(screen.getByLabelText("Default monthly target"), "0");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() =>
        expect(screen.getByText("Enter an amount greater than zero")).toBeInTheDocument(),
      );
      expect(create.mutate).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });

  describe("investment targets: share of income and stretch goal", () => {
    const pickInvestments = (user: ReturnType<typeof renderWithUser>["user"]) =>
      user.selectOptions(
        screen.getByLabelText("What this budget tracks"),
        BudgetGroupSource.INVESTMENTS,
      );

    it("hides the mode toggle and the stretch goal for a spending budget", () => {
      render(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Stretch goal (optional)")).not.toBeInTheDocument();
    });

    it("offers fixed amount vs share of income and a stretch goal once the source is investments", async () => {
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      await pickInvestments(user);

      expect(screen.getByRole("radio", { name: "Fixed amount" })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      expect(screen.getByRole("radio", { name: "Share of income" })).toHaveAttribute(
        "aria-checked",
        "false",
      );
      expect(screen.getByLabelText("Stretch goal (optional)")).toBeInTheDocument();
      expect(screen.queryByLabelText("Share of expected income (%)")).not.toBeInTheDocument();
    });

    it("submits the share and keeps the default amount as the fallback", async () => {
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      await user.type(screen.getByLabelText("Name"), "Investing");
      await pickInvestments(user);
      await user.click(screen.getByRole("radio", { name: "Share of income" }));

      expect(screen.getByText(/fallback for a month with no income/)).toBeInTheDocument();
      await user.type(screen.getByLabelText("Share of expected income (%)"), "20");
      await user.type(screen.getByLabelText("Default monthly target"), "3000");
      await user.type(screen.getByLabelText("Stretch goal (optional)"), "2000");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(create.mutate).toHaveBeenCalled());
      expect(create.mutate.mock.calls[0]![0]).toMatchObject({
        sourceType: BudgetGroupSource.INVESTMENTS,
        monthlyTarget: 3000,
        incomePct: 20,
        stretchTarget: 2000,
      });
    });

    it("refuses share-of-income mode with no share typed", async () => {
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      await user.type(screen.getByLabelText("Name"), "Investing");
      await pickInvestments(user);
      await user.click(screen.getByRole("radio", { name: "Share of income" }));
      await user.type(screen.getByLabelText("Default monthly target"), "3000");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(screen.getByText("Enter a share of income")).toBeInTheDocument());
      expect(create.mutate).not.toHaveBeenCalled();
    });

    it("drops the share when switching back to a fixed amount", async () => {
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      await user.type(screen.getByLabelText("Name"), "Investing");
      await pickInvestments(user);
      await user.click(screen.getByRole("radio", { name: "Share of income" }));
      await user.type(screen.getByLabelText("Share of expected income (%)"), "20");
      await user.click(screen.getByRole("radio", { name: "Fixed amount" }));
      await user.type(screen.getByLabelText("Default monthly target"), "3000");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(create.mutate).toHaveBeenCalled());
      expect(create.mutate.mock.calls[0]![0]).toMatchObject({
        incomePct: null,
        stretchTarget: null,
      });
    });

    it("sends both as null when the source is not investments, whatever was typed", async () => {
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      await user.type(screen.getByLabelText("Name"), "Investing");
      await pickInvestments(user);
      await user.type(screen.getByLabelText("Stretch goal (optional)"), "2000");
      await user.selectOptions(
        screen.getByLabelText("What this budget tracks"),
        BudgetGroupSource.FUND_DEPOSITS,
      );
      await user.type(screen.getByLabelText("Default monthly target"), "3000");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(create.mutate).toHaveBeenCalled());
      expect(create.mutate.mock.calls[0]![0]).toMatchObject({
        sourceType: BudgetGroupSource.FUND_DEPOSITS,
        incomePct: null,
        stretchTarget: null,
      });
    });

    it("pre-selects share of income when editing a budget that uses one", async () => {
      const { user } = renderWithUser(
        <BudgetGroupFormDialog open onOpenChange={vi.fn()} budgetGroup={investing} />,
      );

      expect(screen.getByRole("radio", { name: "Share of income" })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      expect(screen.getByLabelText("Share of expected income (%)")).toHaveValue(20);
      expect(screen.getByLabelText("Stretch goal (optional)")).toHaveValue("2000");

      await user.click(screen.getByRole("button", { name: "Update" }));
      await waitFor(() => expect(update.mutate).toHaveBeenCalled());
      expect(update.mutate.mock.calls[0]![0]).toEqual({
        id: "bg-2",
        data: {
          name: "Investing",
          icon: null,
          color: "#6366f1",
          monthlyTarget: 3000,
          sourceType: BudgetGroupSource.INVESTMENTS,
          incomePct: 20,
          stretchTarget: 2000,
        },
      });
    });
  });

  describe("money fields", () => {
    it("starts a new budget's target empty, on its placeholder, with the currency in front", () => {
      render(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      const target = screen.getByLabelText("Default monthly target");
      expect(target).toHaveValue("");
      expect(target).toHaveAttribute("inputmode", "decimal");
      expect(target).toHaveAttribute("placeholder", "0.00");
      expect(screen.getAllByText("R$").length).toBeGreaterThan(0);
    });

    it("reads a comma decimal", async () => {
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      await user.type(screen.getByLabelText("Name"), "Casa");
      await user.type(screen.getByLabelText("Default monthly target"), "2.500,50");
      await user.click(screen.getByRole("button", { name: "Create" }));
      await waitFor(() => expect(create.mutate).toHaveBeenCalled());
      expect(create.mutate.mock.calls[0]![0]).toMatchObject({ monthlyTarget: 2500.5 });
    });

    it("asks for an amount when the target is left empty, in words", async () => {
      const { user } = renderWithUser(<BudgetGroupFormDialog open onOpenChange={vi.fn()} />);
      await user.type(screen.getByLabelText("Name"), "Casa");
      await user.click(screen.getByRole("button", { name: "Create" }));
      await waitFor(() =>
        expect(screen.getByText("Enter an amount greater than zero")).toBeInTheDocument(),
      );
      expect(create.mutate).not.toHaveBeenCalled();
    });
  });
});
