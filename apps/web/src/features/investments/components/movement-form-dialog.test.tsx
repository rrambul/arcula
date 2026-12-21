import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MovementFormDialog } from "./movement-form-dialog";
import { MovementType } from "@arcula/shared-types";
import { makeInvestmentMovement, renderWithUser } from "@/test-utils";

const { add, update } = vi.hoisted(() => ({
  add: { mutate: vi.fn(), isPending: false },
  update: { mutate: vi.fn(), isPending: false },
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

vi.mock("../api/use-investments", () => ({
  useAddMovement: () => add,
  useUpdateMovement: () => update,
}));

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  investmentId: "inv-1",
  investmentName: "Tesouro Selic",
  currentTotal: 10000,
};

describe("MovementFormDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the add title with a type selector", () => {
    render(<MovementFormDialog {...baseProps} />);
    expect(screen.getByText("Add movement")).toBeInTheDocument();
    expect(screen.getByLabelText("Type")).toBeInTheDocument();
  });

  it("offers aporte, resgate and provento options", () => {
    render(<MovementFormDialog {...baseProps} />);
    expect(screen.getByRole("option", { name: "Contribution" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Withdrawal" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Income (dividend/JCP)" })).toBeInTheDocument();
  });

  it("records a provento and shows the income hint", async () => {
    const { user } = renderWithUser(<MovementFormDialog {...baseProps} />);
    await user.selectOptions(screen.getByLabelText("Type"), MovementType.PROVENTO);
    await user.type(screen.getByLabelText(/Amount/), "120");
    expect(screen.getByText(/doesn't change your invested total/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(add.mutate).toHaveBeenCalled());
    const [payload] = add.mutate.mock.calls[0]!;
    expect(payload.data).toMatchObject({ amount: 120, type: MovementType.PROVENTO });
  });

  it("warns when a resgate exceeds the current total without blocking submit", async () => {
    const { user } = renderWithUser(<MovementFormDialog {...baseProps} />);
    await user.selectOptions(screen.getByLabelText("Type"), MovementType.RESGATE);
    await user.type(screen.getByLabelText(/Amount/), "15000");
    expect(
      screen.getByText("This withdrawal is larger than the position's current total."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(add.mutate).toHaveBeenCalled());
  });

  it("previews a resgate from the current total and stops the new total at zero", async () => {
    const { user } = renderWithUser(<MovementFormDialog {...baseProps} />);
    await user.selectOptions(screen.getByLabelText("Type"), MovementType.RESGATE);
    await user.type(screen.getByLabelText(/Amount/), "2500");
    expect(screen.getByText("R$7500.00")).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Amount/));
    await user.type(screen.getByLabelText(/Amount/), "15000");
    expect(screen.getByText("R$0.00")).toBeInTheDocument();
  });

  it("says a marked value stays as it is after saving", () => {
    const { rerender } = render(<MovementFormDialog {...baseProps} />);
    expect(screen.queryByText(/Saving doesn't change/)).not.toBeInTheDocument();
    rerender(<MovementFormDialog {...baseProps} valueMarked />);
    expect(screen.getByText(/Saving doesn't change/)).toBeInTheDocument();
  });

  it("shows no new total for a planned movement, which changes nothing yet", async () => {
    const { user } = renderWithUser(<MovementFormDialog {...baseProps} />);
    await user.type(screen.getByLabelText(/Amount/), "500");
    expect(screen.getByText("R$10500.00")).toBeInTheDocument();
    await user.click(screen.getByLabelText("Hasn't happened yet (planned)"));
    expect(screen.queryByText("R$10500.00")).not.toBeInTheDocument();
  });

  it("can leave an aporte out of the month's transactions", async () => {
    const { user } = renderWithUser(<MovementFormDialog {...baseProps} />);
    await user.type(screen.getByLabelText(/Amount/), "50");
    await user.click(screen.getByLabelText("Add to this month's transactions"));
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(add.mutate).toHaveBeenCalled());
    expect(add.mutate.mock.calls[0]![0].data).toMatchObject({ recordTransaction: false });
  });

  it("submits a new aporte movement", async () => {
    const { user } = renderWithUser(<MovementFormDialog {...baseProps} />);
    await user.type(screen.getByLabelText(/Amount/), "500");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(add.mutate).toHaveBeenCalled());
    const [payload] = add.mutate.mock.calls[0]!;
    expect(payload).toMatchObject({
      investmentId: "inv-1",
      data: expect.objectContaining({ amount: 500, type: MovementType.APORTE }),
    });
  });

  it("prefills when editing a withdrawal movement", () => {
    render(
      <MovementFormDialog
        {...baseProps}
        movement={makeInvestmentMovement({ amount: 2500, type: MovementType.RESGATE }) as never}
      />,
    );
    expect(screen.getByText("Edit movement")).toBeInTheDocument();
    expect(screen.getByLabelText(/Amount/)).toHaveValue("2500.00");
  });

  it("shows the movement's date in the date field", () => {
    render(
      <MovementFormDialog
        {...baseProps}
        movement={
          {
            id: "m1",
            type: MovementType.APORTE,
            amount: 100,
            date: "2026-04-10T00:00:00.000Z",
            isPlanned: false,
          } as never
        }
      />,
    );
    expect(screen.getByLabelText("Date")).toHaveValue("2026-04-10");
  });

  it("blocks submit and flags the amount when not positive", async () => {
    const { user } = renderWithUser(<MovementFormDialog {...baseProps} />);
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(screen.getByLabelText(/Amount/)).toHaveAttribute("aria-invalid", "true"),
    );
    expect(add.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(
      <MovementFormDialog {...baseProps} onOpenChange={onOpenChange} />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("submits an edit to an existing movement", async () => {
    const { user } = renderWithUser(
      <MovementFormDialog
        {...baseProps}
        movement={makeInvestmentMovement({ id: "m9", amount: 1000 }) as never}
      />,
    );
    await user.clear(screen.getByLabelText(/Amount/));
    await user.type(screen.getByLabelText(/Amount/), "1500");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
    const [payload] = update.mutate.mock.calls[0]!;
    expect(payload).toMatchObject({
      investmentId: "inv-1",
      movementId: "m9",
      data: expect.objectContaining({ amount: 1500 }),
    });
  });
});
