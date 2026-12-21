import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { FundFormDialog } from "./fund-form-dialog";
import { makeFund, renderWithUser } from "@/test-utils";

// This dialog awaits `mutateAsync` and toasts afterwards — it never calls
// `mutate`, so the stubs only expose the method the component actually uses.
const { create, update } = vi.hoisted(() => ({
  create: { mutateAsync: vi.fn(), isPending: false },
  update: { mutateAsync: vi.fn(), isPending: false },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("../api/use-funds", () => ({
  useCreateFund: () => create,
  useUpdateFund: () => update,
}));

import { toast } from "sonner";

describe("FundFormDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    create.mutateAsync.mockResolvedValue(undefined);
    update.mutateAsync.mockResolvedValue(undefined);
  });

  it("renders the create title with an empty form", () => {
    render(<FundFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("Create goal")).toBeInTheDocument();
    expect(screen.getByLabelText("Name *")).toHaveValue("");
  });

  it("prefills when editing", () => {
    render(
      <FundFormDialog
        open
        onOpenChange={vi.fn()}
        fund={makeFund({ name: "Emergency" }) as never}
      />,
    );
    expect(screen.getByText("Edit goal")).toBeInTheDocument();
    expect(screen.getByLabelText("Name *")).toHaveValue("Emergency");
  });

  it("blocks submit and flags the name when empty", async () => {
    const { user } = renderWithUser(<FundFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Name *")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });

  it("starts with a blank opening amount and today's date showing", () => {
    render(<FundFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByLabelText<HTMLInputElement>("Opening amount *").value).toBe("");
    expect(screen.getByLabelText<HTMLInputElement>("Date *").value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(screen.getByText("How much is already saved today.")).toBeInTheDocument();
  });

  it("shows the stored deadline, date and target when editing", () => {
    render(
      <FundFormDialog
        open
        onOpenChange={vi.fn()}
        fund={
          makeFund({
            name: "Japan",
            date: "2026-03-01T00:00:00.000Z",
            deadline: "2027-09-01T00:00:00.000Z",
            targetAmount: 18000,
          }) as never
        }
      />,
    );
    expect(screen.getByLabelText<HTMLInputElement>("Deadline").value).toBe("2027-09-01");
    expect(screen.getByLabelText<HTMLInputElement>("Date *").value).toBe("2026-03-01");
    expect(screen.getByLabelText<HTMLInputElement>("Target amount").value).toBe("18000.00");
  });

  it("warns, without blocking, about a deadline in the past", async () => {
    const { user } = renderWithUser(<FundFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Deadline"), "2020-01-01");
    expect(screen.getByText("This deadline has already passed.")).toBeInTheDocument();
  });

  it("translates the required-name message", async () => {
    const { user } = renderWithUser(<FundFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  });

  it("closes via Cancel", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(<FundFormDialog open onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  describe("submit payload and success path", () => {
    async function fillNewGoal(user: UserEvent) {
      await user.type(screen.getByLabelText("Name *"), "Trip to Japan");
      await user.type(screen.getByLabelText("Description"), "Flights and hotels");
      await user.type(screen.getByLabelText("Opening amount *"), "2500.5");
      await user.type(screen.getByLabelText("Target amount"), "12000");
      await user.type(screen.getByLabelText("Deadline"), "2026-12-31");
      await user.clear(screen.getByLabelText("Date *"));
      await user.type(screen.getByLabelText("Date *"), "2026-03-15");
    }

    it("coerces the money fields to numbers and the day fields to dates on create", async () => {
      const { user } = renderWithUser(<FundFormDialog open onOpenChange={vi.fn()} />);
      await fillNewGoal(user);
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(create.mutateAsync).toHaveBeenCalled());
      expect(create.mutateAsync.mock.calls[0]![0]).toEqual({
        name: "Trip to Japan",
        description: "Flights and hotels",
        amount: 2500.5,
        targetAmount: 12000,
        deadline: new Date("2026-12-31"),
        categoryId: null,
        date: new Date("2026-03-15"),
      });
    });

    it("toasts and closes the dialog once the create resolves", async () => {
      const onOpenChange = vi.fn();
      const { user } = renderWithUser(<FundFormDialog open onOpenChange={onOpenChange} />);
      await fillNewGoal(user);
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Goal created"));
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(update.mutateAsync).not.toHaveBeenCalled();
    });

    it("edits through the update mutation as { id, data }, never the create one", async () => {
      const onOpenChange = vi.fn();
      const fund = makeFund({ id: "fund-7", name: "Emergency", amount: 5000, date: "2026-01-01" });
      const { user } = renderWithUser(
        <FundFormDialog open onOpenChange={onOpenChange} fund={fund as never} />,
      );

      await user.clear(screen.getByLabelText("Name *"));
      await user.type(screen.getByLabelText("Name *"), "Emergency buffer");
      await user.click(screen.getByRole("button", { name: "Update" }));

      await waitFor(() => expect(update.mutateAsync).toHaveBeenCalled());
      expect(update.mutateAsync.mock.calls[0]![0]).toEqual({
        id: "fund-7",
        data: {
          name: "Emergency buffer",
          description: null,
          amount: 5000,
          targetAmount: null,
          deadline: null,
          categoryId: null,
          date: new Date("2026-01-01"),
        },
      });
      expect(toast.success).toHaveBeenCalledWith("Goal updated");
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(create.mutateAsync).not.toHaveBeenCalled();
    });

    it("accepts a zero opening amount: a goal can start empty", async () => {
      const onOpenChange = vi.fn();
      const { user } = renderWithUser(<FundFormDialog open onOpenChange={onOpenChange} />);

      await user.type(screen.getByLabelText("Name *"), "Trip to Japan");
      await user.clear(screen.getByLabelText("Date *"));
      await user.type(screen.getByLabelText("Date *"), "2026-03-15");
      await user.type(screen.getByLabelText("Opening amount *"), "0");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(create.mutateAsync).toHaveBeenCalled());
      expect(create.mutateAsync.mock.calls[0]![0]).toMatchObject({ amount: 0 });
      expect(screen.queryByText("Enter an amount greater than zero")).not.toBeInTheDocument();
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it("asks for an amount, saying 0 is fine, when the field is left blank", async () => {
      const { user } = renderWithUser(<FundFormDialog open onOpenChange={vi.fn()} />);

      await user.type(screen.getByLabelText("Name *"), "Trip to Japan");
      await user.click(screen.getByRole("button", { name: "Create" }));

      expect(await screen.findByText("Enter an amount (0 is fine)")).toBeInTheDocument();
      expect(create.mutateAsync).not.toHaveBeenCalled();
    });

    it("keeps the dialog open, without an unhandled rejection, when the create fails", async () => {
      create.mutateAsync.mockRejectedValue(new Error("boom"));
      const onOpenChange = vi.fn();
      const { user } = renderWithUser(<FundFormDialog open onOpenChange={onOpenChange} />);
      await fillNewGoal(user);
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(create.mutateAsync).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(toast.success).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it("keeps the dialog open, without an unhandled rejection, when the update fails", async () => {
      update.mutateAsync.mockRejectedValue(new Error("boom"));
      const onOpenChange = vi.fn();
      const fund = makeFund({ id: "fund-7", name: "Emergency", amount: 5000, date: "2026-01-01" });
      const { user } = renderWithUser(
        <FundFormDialog open onOpenChange={onOpenChange} fund={fund as never} />,
      );
      await user.click(screen.getByRole("button", { name: "Update" }));

      await waitFor(() => expect(update.mutateAsync).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(toast.success).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });
});
