import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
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
  it("shows the title and description and confirms", () => {
    const { onConfirm } = setup();
    expect(screen.getByText("Delete goal")).toBeInTheDocument();
    expect(screen.getByText("Delete Trip?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("cancels", () => {
    const { onClose, onConfirm } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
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
