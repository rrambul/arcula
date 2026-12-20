import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useToggleInstallmentPaid } from "./use-toggle-installment-paid";

const { update } = vi.hoisted(() => ({ update: { mutate: vi.fn(), isPending: false } }));
vi.mock("@/features/transactions/api/use-transactions", () => ({
  useUpdateTransaction: () => update,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

import { toast } from "sonner";

beforeEach(() => {
  vi.clearAllMocks();
  update.mutate.mockImplementation((_vars, opts) => opts?.onSuccess?.());
});

describe("useToggleInstallmentPaid", () => {
  it("marks a pending parcela paid and offers to undo it from the toast", () => {
    const { result } = renderHook(() => useToggleInstallmentPaid());
    result.current.toggle("t1", "PLANNED");

    expect(update.mutate).toHaveBeenCalledWith(
      { id: "t1", data: { status: "PAID" } },
      expect.anything(),
    );
    const [message, options] = vi.mocked(toast.success).mock.calls[0]!;
    expect(message).toBe("Installment marked as paid");
    const action = (options as { action: { label: string; onClick: () => void } }).action;
    expect(action.label).toBe("Undo");

    action.onClick();
    expect(update.mutate).toHaveBeenLastCalledWith(
      { id: "t1", data: { status: "PLANNED" } },
      expect.anything(),
    );
  });

  it("undoes an overdue parcela marked paid back to overdue, not planned", () => {
    const { result } = renderHook(() => useToggleInstallmentPaid());
    result.current.toggle("t2", "OVERDUE");

    expect(update.mutate).toHaveBeenCalledWith(
      { id: "t2", data: { status: "PAID" } },
      expect.anything(),
    );
    const [, options] = vi.mocked(toast.success).mock.calls[0]!;
    (options as { action: { label: string; onClick: () => void } }).action.onClick();
    expect(update.mutate).toHaveBeenLastCalledWith(
      { id: "t2", data: { status: "OVERDUE" } },
      expect.anything(),
    );
    expect(vi.mocked(toast.success).mock.calls[1]![0]).toBe("Installment marked as unpaid");
  });
});
