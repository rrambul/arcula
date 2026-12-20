import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { makeProposedAction, renderWithProviders, useMutationStub } from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useConfirmProposedAction: vi.fn(),
  useRejectProposedAction: vi.fn(),
}));

import { useConfirmProposedAction, useRejectProposedAction } from "@/api/use-finances";
import { ActionConfirmCard } from "../components/action-confirm-card";

const confirm = useMutationStub();
const reject = useMutationStub();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useConfirmProposedAction).mockReturnValue(confirm as never);
  vi.mocked(useRejectProposedAction).mockReturnValue(reject as never);
});

describe("ActionConfirmCard", () => {
  it("states that nothing has happened yet", () => {
    renderWithProviders(<ActionConfirmCard action={makeProposedAction()} />);
    expect(screen.getByText(/nothing has changed yet/i)).toBeTruthy();
  });

  it("shows every field of the proposed write up front", () => {
    renderWithProviders(<ActionConfirmCard action={makeProposedAction()} />);
    expect(screen.getByText("Coffee")).toBeTruthy();
    expect(screen.getByText("R$ 12,50")).toBeTruthy();
    expect(screen.getByText("Amount")).toBeTruthy();
  });

  it("sends only the action id when confirming", () => {
    renderWithProviders(<ActionConfirmCard action={makeProposedAction()} />);
    fireEvent.click(screen.getByLabelText("Confirm"));
    expect(confirm.mutate).toHaveBeenCalledWith("action-1", expect.anything());
  });

  it("dismisses without writing anything", () => {
    renderWithProviders(<ActionConfirmCard action={makeProposedAction()} />);
    fireEvent.click(screen.getByLabelText("Dismiss"));
    expect(reject.mutate).toHaveBeenCalledWith("action-1", expect.anything());
    expect(confirm.mutate).not.toHaveBeenCalled();
  });

  it("warns and changes the verb for a destructive action", () => {
    renderWithProviders(
      <ActionConfirmCard
        action={makeProposedAction({ destructive: true, kind: "delete_transaction" })}
      />,
    );
    expect(screen.getByText("Deletes data")).toBeTruthy();
    expect(screen.getByLabelText("Yes, delete")).toBeTruthy();
  });

  it("says how many records a multi-row write creates", () => {
    renderWithProviders(<ActionConfirmCard action={makeProposedAction({ writeCount: 12 })} />);
    expect(screen.getByText("Creates 12 records.")).toBeTruthy();
  });

  it("offers no buttons once decided, and says what happened", () => {
    renderWithProviders(<ActionConfirmCard action={makeProposedAction({ status: "CONFIRMED" })} />);
    expect(screen.getByText("Done")).toBeTruthy();
    expect(screen.queryByLabelText("Confirm")).toBeNull();
  });

  it("surfaces why a failed action did not go through", () => {
    renderWithProviders(
      <ActionConfirmCard
        action={makeProposedAction({
          status: "FAILED",
          error: "The data changed since proposing.",
        })}
      />,
    );
    expect(screen.getByText("The data changed since proposing.")).toBeTruthy();
  });
});
