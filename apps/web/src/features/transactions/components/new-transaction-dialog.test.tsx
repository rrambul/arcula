import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { TransactionType } from "@arcula/shared-types";
import { NewTransactionDialog } from "./new-transaction-dialog";
import { useUiStore } from "@/lib/stores/ui-store";
import { useMonthStore } from "@/lib/stores/month-store";

const { formMounts } = vi.hoisted(() => ({ formMounts: { count: 0 } }));

vi.mock("next/navigation", () => ({ usePathname: vi.fn(() => window.location.pathname) }));

vi.mock("./transaction-form-dialog", async () => {
  const { useEffect } = await import("react");
  return {
    TransactionFormDialog: (props: {
      open: boolean;
      onOpenChange: (open: boolean) => void;
      defaultType?: TransactionType;
      defaultMonth?: string;
    }) => {
      useEffect(() => {
        formMounts.count++;
      }, []);
      return props.open ? (
        <div role="dialog">
          <span>type:{props.defaultType ?? "none"}</span>
          <span>month:{props.defaultMonth}</span>
          <button onClick={() => props.onOpenChange(false)}>close</button>
        </div>
      ) : null;
    },
  };
});

import { usePathname } from "next/navigation";
const mockPathname = vi.mocked(usePathname);

describe("NewTransactionDialog", () => {
  beforeEach(() => {
    formMounts.count = 0;
    mockPathname.mockImplementation(() => window.location.pathname);
    useMonthStore.setState({ picked: "2026-03" });
  });

  it("does not mount the form (or its queries) until something opens it", () => {
    render(<NewTransactionDialog />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(formMounts.count).toBe(0);
  });

  it("opens on the requested type, dated in the selected month", () => {
    render(<NewTransactionDialog />);
    act(() => useUiStore.getState().openNewTransaction(TransactionType.RECEIVABLE));

    expect(screen.getByText(`type:${TransactionType.RECEIVABLE}`)).toBeInTheDocument();
    expect(screen.getByText("month:2026-03")).toBeInTheDocument();
  });

  it("closes through the store and stays mounted for the close animation", () => {
    render(<NewTransactionDialog />);
    act(() => useUiStore.getState().openNewTransaction(TransactionType.EXPENSE));

    fireEvent.click(screen.getByText("close"));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(useUiStore.getState().newTransaction).toMatchObject({
      open: false,
      type: TransactionType.EXPENSE,
    });
    expect(formMounts.count).toBe(1);
  });

  it("closes when the route changes", () => {
    const { rerender } = render(<NewTransactionDialog />);
    act(() => useUiStore.getState().openNewTransaction());
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    mockPathname.mockImplementation(() => "/somewhere-else");
    rerender(<NewTransactionDialog />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(useUiStore.getState().newTransaction.open).toBe(false);
  });
});
