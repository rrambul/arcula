import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { PlanPurchaseListDialog } from "./plan-purchase-list-dialog";
import { makePurchaseList, renderWithUser } from "@/test-utils";
import type { UserEvent } from "@testing-library/user-event";

const { plan, lists } = vi.hoisted(() => ({
  plan: { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false },
  lists: { current: [] as any[] },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));
vi.mock("../api/use-purchase-lists", () => ({
  usePlanPurchaseList: () => plan,
  usePurchaseLists: () => ({ data: lists.current }),
}));

const party = makePurchaseList({ id: "party", name: "Party", total: 340 });
const room = makePurchaseList({ id: "room", name: "Room", wishlistItemId: "entry" });
const submit = (user: UserEvent) =>
  user.click(screen.getByRole("button", { name: "Add to month" }));

beforeEach(() => {
  vi.clearAllMocks();
  lists.current = [party, room];
});

describe("PlanPurchaseListDialog", () => {
  it("renders nothing without a target", () => {
    render(<PlanPurchaseListDialog target={null} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("offers only the lists not yet planned, and requires one", async () => {
    const { user } = renderWithUser(
      <PlanPurchaseListDialog target={{ month: "2027-02" }} onClose={vi.fn()} />,
    );
    expect(screen.getByRole("option", { name: "Party · R$340.00" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Room/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Month")).toHaveValue("2027-02");
    await submit(user);
    // The placeholder option reads "Choose a list" too, so check the message the select points to.
    await waitFor(() =>
      expect(screen.getByLabelText("List")).toHaveAccessibleDescription("Choose a list"),
    );
    expect(plan.mutateAsync).not.toHaveBeenCalled();
  });

  it("plans the picked list with the chosen term and tier, then closes", async () => {
    plan.mutateAsync.mockResolvedValue(party);
    const onClose = vi.fn();
    const { user } = renderWithUser(
      <PlanPurchaseListDialog target={{ month: "2027-02" }} onClose={onClose} />,
    );
    await user.selectOptions(screen.getByLabelText("List"), "party");
    await user.click(screen.getByLabelText("Long term"));
    await user.selectOptions(screen.getByLabelText("Category"), "LUXURY");
    await submit(user);
    await waitFor(() =>
      expect(plan.mutateAsync).toHaveBeenCalledWith({
        id: "party",
        data: { plannedDate: "2027-02-01", category: "LONG_TERM", tier: "LUXURY" },
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("Added to Feb 2027");
  });

  it("stays open when the plan fails", async () => {
    plan.mutateAsync.mockRejectedValue(new Error("already planned"));
    const onClose = vi.fn();
    const { user } = renderWithUser(
      <PlanPurchaseListDialog target={{ list: party }} onClose={onClose} />,
    );
    await submit(user);
    await waitFor(() => expect(plan.mutateAsync).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("requires a month", async () => {
    const { user } = renderWithUser(
      <PlanPurchaseListDialog target={{ list: party }} onClose={vi.fn()} />,
    );
    await user.clear(screen.getByLabelText("Month"));
    await submit(user);
    expect(await screen.findByText("Choose a month")).toBeInTheDocument();
  });

  it("points to the lists page when nothing is left to plan", async () => {
    lists.current = [room];
    const onClose = vi.fn();
    const { user } = renderWithUser(<PlanPurchaseListDialog target={{}} onClose={onClose} />);
    expect(screen.getByText(/No list is ready to plan/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to month" })).toBeDisabled();
    await user.click(screen.getByRole("link", { name: "Go to purchase lists" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("closes from Cancel", async () => {
    const onClose = vi.fn();
    const { user } = renderWithUser(
      <PlanPurchaseListDialog target={{ list: party }} onClose={onClose} />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});
