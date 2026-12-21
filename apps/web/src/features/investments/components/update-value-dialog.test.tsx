import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { UpdateValueDialog } from "./update-value-dialog";
import { makeInvestment, renderWithUser } from "@/test-utils";

const { upd } = vi.hoisted(() => ({
  upd: { mutate: vi.fn(), isPending: false },
}));

vi.mock("../api/use-investments", () => ({
  useUpdateInvestment: () => upd,
}));

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  investment: makeInvestment({
    id: "inv-1",
    name: "Tesouro Selic 2029",
    amount: 10000,
    totalAmount: 12000,
    currentValue: 13000,
  }) as never,
};

describe("UpdateValueDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the title and the position name in the description", () => {
    render(<UpdateValueDialog {...baseProps} />);
    expect(screen.getByText("Update value")).toBeInTheDocument();
    expect(screen.getByText(/Tesouro Selic 2029/)).toBeInTheDocument();
  });

  it("prefills the current value", () => {
    render(<UpdateValueDialog {...baseProps} />);
    expect(screen.getByLabelText("Current value")).toHaveValue("13000.00");
  });

  it("falls back to the total amount when no current value is set", () => {
    render(
      <UpdateValueDialog
        {...baseProps}
        investment={
          makeInvestment({
            id: "inv-2",
            name: "CDB",
            amount: 5000,
            totalAmount: 7000,
            currentValue: null,
          }) as never
        }
      />,
    );
    expect(screen.getByLabelText("Current value")).toHaveValue("7000.00");
  });

  it("submits the new current value through the update mutation", async () => {
    const { user } = renderWithUser(<UpdateValueDialog {...baseProps} />);
    await user.clear(screen.getByLabelText("Current value"));
    await user.type(screen.getByLabelText("Current value"), "14000");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(upd.mutate).toHaveBeenCalled());
    const [payload] = upd.mutate.mock.calls[0]!;
    expect(payload).toMatchObject({
      id: "inv-1",
      data: expect.objectContaining({ currentValue: 14000 }),
    });
  });

  it("names the last value and its day under the field", () => {
    render(
      <UpdateValueDialog
        {...baseProps}
        investment={
          makeInvestment({
            name: "Marked",
            currentValue: 13000,
            valueUpdatedAt: "2026-12-05T00:00:00.000Z",
          }) as never
        }
      />,
    );
    expect(screen.getByText(/^Last value: .*13[.,]000.* on 12\/05\/2026$/)).toBeInTheDocument();
  });

  it("asks for a value instead of saving a blank one", async () => {
    const { user } = renderWithUser(<UpdateValueDialog {...baseProps} />);
    await user.clear(screen.getByLabelText("Current value"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter the current value")).toBeInTheDocument();
    expect(screen.getByLabelText("Current value")).toHaveAttribute(
      "aria-describedby",
      "upd-currentValue-error",
    );
    expect(upd.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(
      <UpdateValueDialog {...baseProps} onOpenChange={onOpenChange} />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
