import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDeleteDialog } from "./confirm-delete-dialog";

function setup(over: Partial<React.ComponentProps<typeof ConfirmDeleteDialog>> = {}) {
  const props = {
    open: true,
    title: "Delete goal",
    description: "Delete Trip?",
    isPending: false,
    onConfirm: vi.fn(),
    onClose: vi.fn(),
    ...over,
  };
  render(<ConfirmDeleteDialog {...props} />);
  return props;
}

describe("ConfirmDeleteDialog", () => {
  it("shows the title and description and confirms", async () => {
    const user = userEvent.setup();
    const { onConfirm } = setup();
    expect(screen.getByText("Delete goal")).toBeInTheDocument();
    expect(screen.getByText("Delete Trip?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("cancels", async () => {
    const user = userEvent.setup();
    const { onClose, onConfirm } = setup();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("shows progress and blocks a second confirm while deleting", () => {
    setup({ isPending: true });
    expect(screen.getByRole("button", { name: /deleting/i })).toBeDisabled();
  });

  it("renders nothing when closed", () => {
    setup({ open: false });
    expect(screen.queryByText("Delete goal")).not.toBeInTheDocument();
  });

  it("renders extra content and a custom, disableable confirm", () => {
    setup({ children: <p>Move to</p>, confirmLabel: "Move and delete", confirmDisabled: true });
    expect(screen.getByText("Move to")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move and delete" })).toBeDisabled();
  });
});
