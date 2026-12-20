import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { toast } from "sonner";
import { ConfirmPurchaseDialog } from "./installment-purchase-dialogs";
import { makeInstallmentPurchase } from "@/test-utils";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";

const { confirm, remove } = vi.hoisted(() => ({
  confirm: { mutate: vi.fn(), isPending: false },
  remove: { mutate: vi.fn(), isPending: false },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../api/use-installments", () => ({
  useConfirmInstallmentPurchase: () => confirm,
  useDeleteInstallmentPurchase: () => remove,
}));

const purchase = makeInstallmentPurchase({
  id: "p1",
  title: "Sofá",
  isPlanned: true,
}) as unknown as InstallmentPurchaseWithDetails;

function clickConfirm() {
  const buttons = screen.getAllByRole("button", { name: "Confirm purchase" });
  fireEvent.click(buttons[buttons.length - 1]!);
}

describe("ConfirmPurchaseDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("confirms the purchase and closes on success", () => {
    confirm.mutate.mockImplementationOnce((_vars: unknown, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    const onClose = vi.fn();
    render(<ConfirmPurchaseDialog purchase={purchase} onClose={onClose} />);

    clickConfirm();

    expect(confirm.mutate).toHaveBeenCalledWith(
      { id: "p1", data: { markElapsedAsPaid: true } },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("stays open with no second error toast when confirming fails", () => {
    confirm.mutate.mockImplementationOnce(
      (_vars: unknown, opts: { onError?: (e: Error) => void }) => opts.onError?.(new Error("boom")),
    );
    const onClose = vi.fn();
    render(<ConfirmPurchaseDialog purchase={purchase} onClose={onClose} />);

    clickConfirm();

    expect(confirm.mutate).toHaveBeenCalled();
    // The global MutationCache handler shows the one error toast.
    expect(toast.error).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
