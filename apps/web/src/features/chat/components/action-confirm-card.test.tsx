import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { renderWithUser } from "@/test-utils";
import type { ProposedAction } from "@arcula/shared-types";
import { toast } from "sonner";
import { ActionConfirmCard } from "./action-confirm-card";
import { PROPOSED_ACTION_FIELD_KEYS } from "@arcula/shared-types";
import enMessages from "../../../../messages/en.json";
import ptMessages from "../../../../messages/pt-BR.json";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mockConfirm = vi.fn();
const mockReject = vi.fn();

vi.mock("../api/use-chat", () => ({
  useConfirmAction: vi.fn(() => ({ mutateAsync: mockConfirm, isPending: false })),
  useRejectAction: vi.fn(() => ({ mutateAsync: mockReject, isPending: false })),
}));

function makeAction(overrides: Partial<ProposedAction> = {}): ProposedAction {
  return {
    id: "action-1",
    kind: "create_transaction",
    summary: "Record expense R$ 12,50 — Coffee",
    fields: [
      { key: "title", value: "Coffee" },
      { key: "amount", value: "R$ 12,50" },
      { key: "category", value: "Food" },
    ],
    status: "PENDING",
    destructive: false,
    writeCount: 1,
    affectedCount: null,
    error: null,
    expiresAt: "2026-07-31T13:00:00.000Z",
    createdAt: "2026-07-31T12:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockConfirm.mockResolvedValue({ status: "CONFIRMED" });
  mockReject.mockResolvedValue({ status: "REJECTED" });
});

describe("ActionConfirmCard", () => {
  it("states plainly that nothing has happened yet", () => {
    render(<ActionConfirmCard action={makeAction()} />);
    expect(screen.getByText(/nothing has changed yet/i)).toBeInTheDocument();
  });

  it("shows every field of the proposed action up front, not behind a toggle", () => {
    // The field list IS the security control — it must never be collapsed.
    render(<ActionConfirmCard action={makeAction()} />);
    expect(screen.getByText("Coffee")).toBeInTheDocument();
    expect(screen.getByText("R$ 12,50")).toBeInTheDocument();
    expect(screen.getByText("Food")).toBeInTheDocument();
    expect(screen.getByText("Amount")).toBeInTheDocument();
  });

  it("sends only the action id when confirming", async () => {
    const { user } = renderWithUser(<ActionConfirmCard action={makeAction()} />);
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(mockConfirm).toHaveBeenCalledWith("action-1"));
  });

  it("hands the server's answer to onDecided, so the card can become a receipt", async () => {
    const onDecided = vi.fn();
    const { user } = renderWithUser(
      <ActionConfirmCard action={makeAction()} onDecided={onDecided} />,
    );
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(onDecided).toHaveBeenCalledWith({ status: "CONFIRMED" }));

    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    await waitFor(() => expect(onDecided).toHaveBeenLastCalledWith({ status: "REJECTED" }));
  });

  it("dismisses without writing anything", async () => {
    const { user } = renderWithUser(<ActionConfirmCard action={makeAction()} />);
    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    await waitFor(() => expect(mockReject).toHaveBeenCalledWith("action-1"));
    expect(mockConfirm).not.toHaveBeenCalled();
  });

  it("warns harder and changes the verb for a destructive action", () => {
    render(
      <ActionConfirmCard action={makeAction({ destructive: true, kind: "delete_transaction" })} />,
    );
    expect(screen.getByText(/deletes data/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /yes, delete/i })).toBeInTheDocument();
  });

  it("says how many records a multi-row action writes", () => {
    render(<ActionConfirmCard action={makeAction({ writeCount: 12 })} />);
    expect(screen.getByText(/creates 12 records/i)).toBeInTheDocument();
  });

  it("does not mention a record count for an ordinary single write", () => {
    render(<ActionConfirmCard action={makeAction()} />);
    expect(screen.queryByText(/creates .* records/i)).not.toBeInTheDocument();
  });

  it("offers no buttons once the action has been decided", () => {
    render(<ActionConfirmCard action={makeAction({ status: "CONFIRMED" })} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Done")).toBeInTheDocument();
  });

  it("shows why a failed action did not go through", () => {
    render(
      <ActionConfirmCard
        action={makeAction({ status: "FAILED", error: "The data behind this action changed." })}
      />,
    );
    expect(screen.getByText(/the data behind this action changed/i)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("translates every field key the server can emit, in both locales", () => {
    // A missing label would render a raw identifier next to a money amount the
    // user is about to approve, so this checks the canonical list rather than a
    // sample of whatever this test happened to render.
    const en = (enMessages as Record<string, any>).chat.actions.field;
    const pt = (ptMessages as Record<string, any>).chat.actions.field;
    for (const key of PROPOSED_ACTION_FIELD_KEYS) {
      expect(en[key], `missing en label for field "${key}"`).toBeTruthy();
      expect(pt[key], `missing pt-BR label for field "${key}"`).toBeTruthy();
    }
  });

  it("shows exactly one error message when confirming fails", async () => {
    // The hook opts out of the global toast, so this card's message is the only one.
    mockConfirm.mockRejectedValue(new Error("boom"));
    const { user } = renderWithUser(<ActionConfirmCard action={makeAction()} />);
    await user.click(screen.getByRole("button", { name: /confirm/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith("That didn't go through. Ask the assistant again.");
  });
});
