import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { toast } from "sonner";
import { ConfirmPurchaseDialog } from "./installment-purchase-dialogs";
import { makeInstallmentPurchase, renderWithUser } from "@/test-utils";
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

async function clickConfirm(user: UserEvent) {
  const buttons = screen.getAllByRole("button", { name: "Confirm purchase" });
  await user.click(buttons[buttons.length - 1]!);
}

describe("ConfirmPurchaseDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("confirms the purchase and closes on success", async () => {
    confirm.mutate.mockImplementationOnce((_vars: unknown, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    const onClose = vi.fn();
    const { user } = renderWithUser(
      <ConfirmPurchaseDialog purchase={purchase} onClose={onClose} />,
    );

    await clickConfirm(user);

    expect(confirm.mutate).toHaveBeenCalledWith(
      { id: "p1", data: { markElapsedAsPaid: true } },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("stays open with no second error toast when confirming fails", async () => {
    confirm.mutate.mockImplementationOnce(
      (_vars: unknown, opts: { onError?: (e: Error) => void }) => opts.onError?.(new Error("boom")),
    );
    const onClose = vi.fn();
    const { user } = renderWithUser(
      <ConfirmPurchaseDialog purchase={purchase} onClose={onClose} />,
    );

    await clickConfirm(user);

    expect(confirm.mutate).toHaveBeenCalled();
    // The global MutationCache handler shows the one error toast.
    expect(toast.error).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
