import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { InstallmentFormDialog } from "./installment-form-dialog";
import { makeInstallmentPurchase, renderWithUser } from "@/test-utils";

const { create, update, reschedule } = vi.hoisted(() => ({
  create: { mutate: vi.fn(), isPending: false },
  update: { mutate: vi.fn(), isPending: false },
  reschedule: { mutate: vi.fn(), isPending: false },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../api/use-installments", () => ({
  useCreateInstallmentPurchase: () => create,
  useUpdateInstallmentPurchase: () => update,
  useRescheduleInstallmentPurchase: () => reschedule,
}));
vi.mock("@/features/categories", () => ({
  useCategories: () => ({
    data: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Home",
        type: "EXPENSE",
      },
    ],
  }),
}));
vi.mock("@/features/credit-cards", () => ({ useCreditCards: () => ({ data: [] }) }));
vi.mock("@/features/funds", () => ({ useFunds: () => ({ data: [] }) }));

describe("InstallmentFormDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the create title with an empty form", () => {
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("New installment purchase")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
  });

  it("prefills the form when editing an existing purchase", () => {
    render(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={makeInstallmentPurchase({ title: "Laptop" }) as any}
      />,
    );
    expect(screen.getByText("Edit installment purchase")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Laptop");
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("blocks submit and flags the title when it is empty", async () => {
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel without submitting", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(create.mutate).not.toHaveBeenCalled();
  });

  const markPaidBox = () => screen.queryByLabelText(/already paid/i);

  it("offers a pre-checked 'mark as paid' checkbox for a backdated first date", async () => {
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    const past = new Date();
    past.setMonth(past.getMonth() - 3);
    await user.clear(screen.getByLabelText("First installment date"));
    await user.type(
      screen.getByLabelText("First installment date"),
      past.toISOString().slice(0, 10),
    );
    expect(markPaidBox()).toBeInTheDocument();
    expect(markPaidBox()).toBeChecked();
  });

  it("hides the 'mark as paid' checkbox when every installment is in the future", async () => {
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    const future = new Date();
    future.setMonth(future.getMonth() + 3);
    await user.clear(screen.getByLabelText("First installment date"));
    await user.type(
      screen.getByLabelText("First installment date"),
      future.toISOString().slice(0, 10),
    );
    expect(markPaidBox()).not.toBeInTheDocument();
  });

  it("drops the 'mark as paid' offer once the purchase is only planned", async () => {
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    const past = new Date();
    past.setMonth(past.getMonth() - 3);
    await user.clear(screen.getByLabelText("First installment date"));
    await user.type(
      screen.getByLabelText("First installment date"),
      past.toISOString().slice(0, 10),
    );
    expect(markPaidBox()).toBeInTheDocument();

    await user.click(screen.getByLabelText(/haven't bought this yet/i));

    expect(markPaidBox()).not.toBeInTheDocument();
  });

  it("sends the planned flag when the purchase hasn't been made yet", async () => {
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText(/Title/), "Sofa");
    const amount = screen.getByLabelText<HTMLInputElement>(/Total amount/);
    await user.clear(amount);
    await user.type(amount, "900");
    await user.selectOptions(
      screen.getByLabelText(/Category/),
      "11111111-1111-4111-8111-111111111111",
    );
    await user.click(screen.getByLabelText(/haven't bought this yet/i));
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() =>
      expect(create.mutate).toHaveBeenCalledWith(
        expect.objectContaining({ isPlanned: true }),
        expect.anything(),
      ),
    );
  });

  it("allows editing the total amount and submits the new value", async () => {
    const { user } = renderWithUser(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={
          makeInstallmentPurchase({ title: "Laptop", totalAmount: 1200, numInstallments: 3 }) as any
        }
      />,
    );
    const amount = screen.getByLabelText<HTMLInputElement>(/Total amount/);
    expect(amount).not.toBeDisabled();

    await user.clear(amount);
    await user.type(amount, "2400");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(update.mutate).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ totalAmount: 2400 }) }),
        expect.anything(),
      ),
    );
    // Re-pricing alone doesn't reshape the plan, so dates the user moved stay put.
    expect(reschedule.mutate).not.toHaveBeenCalled();
  });

  it("saves a title-only edit after the first date is cleared, without rescheduling", async () => {
    const { user } = renderWithUser(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={
          makeInstallmentPurchase({ title: "Laptop", totalAmount: 1200, numInstallments: 3 }) as any
        }
      />,
    );
    const title = screen.getByLabelText<HTMLInputElement>(/Title/);
    await user.clear(screen.getByLabelText("First installment date"));
    await user.clear(title);
    await user.type(title, "Gaming laptop");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(update.mutate).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ title: "Gaming laptop" }) }),
        expect.anything(),
      ),
    );
    expect(reschedule.mutate).not.toHaveBeenCalled();
  });

  it("reschedules when the number of installments changes", async () => {
    update.mutate.mockImplementation((_vars: unknown, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    const { user } = renderWithUser(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={
          makeInstallmentPurchase({ title: "Laptop", totalAmount: 1200, numInstallments: 3 }) as any
        }
      />,
    );
    const count = screen.getByLabelText<HTMLInputElement>(/Number of installments/);
    expect(count).not.toBeDisabled();

    await user.clear(count);
    await user.type(count, "6");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(reschedule.mutate).toHaveBeenCalledWith(
        expect.objectContaining({ data: { numInstallments: 6 } }),
        expect.anything(),
      ),
    );
  });
  it("keeps the dialog open with no second error toast when the reschedule fails", async () => {
    update.mutate.mockImplementation((_vars: unknown, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    reschedule.mutate.mockImplementationOnce(
      (_vars: unknown, opts: { onError?: (e: Error) => void }) => opts.onError?.(new Error("boom")),
    );
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(
      <InstallmentFormDialog
        open
        onOpenChange={onOpenChange}
        purchase={
          makeInstallmentPurchase({ title: "Laptop", totalAmount: 1200, numInstallments: 3 }) as any
        }
      />,
    );
    const count = screen.getByLabelText<HTMLInputElement>(/Number of installments/);
    await user.clear(count);
    await user.type(count, "6");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(reschedule.mutate).toHaveBeenCalled());
    // The global MutationCache handler shows the one error toast.
    expect(toast.error).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("previews the last installment clamped to the end of a shorter month", async () => {
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    await user.clear(screen.getByLabelText(/Total amount/));
    await user.type(screen.getByLabelText(/Total amount/), "1000");
    await user.clear(screen.getByLabelText(/Number of installments/));
    await user.type(screen.getByLabelText(/Number of installments/), "2");
    await user.clear(screen.getByLabelText("First installment date"));
    await user.type(screen.getByLabelText("First installment date"), "2026-01-31");

    // Jan 31 + 1 month is Feb 28, as the generated parcela will be, not Mar 3.
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("28/02/2026"));
  });

  it("previews the last parcela when the total does not split evenly", async () => {
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    await user.clear(screen.getByLabelText(/Total amount/));
    await user.type(screen.getByLabelText(/Total amount/), "1000");
    await user.clear(screen.getByLabelText(/Number of installments/));
    await user.type(screen.getByLabelText(/Number of installments/), "3");

    // Two parcelas of R$ 333,33 and a last one of R$ 333,34, as the API generates them.
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/3x R\$\s?333,33/));
    expect(screen.getByRole("status")).toHaveTextContent(/last R\$\s?333,34/);
  });

  it("does not mention the last parcela when every parcela is the same", async () => {
    const { user } = renderWithUser(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    await user.clear(screen.getByLabelText(/Total amount/));
    await user.type(screen.getByLabelText(/Total amount/), "1200");
    await user.clear(screen.getByLabelText(/Number of installments/));
    await user.type(screen.getByLabelText(/Number of installments/), "3");

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/3x R\$\s?400,00/));
    expect(screen.getByRole("status")).not.toHaveTextContent(/last/);
  });

  it("blocks saving an edited purchase with an empty title", async () => {
    const { user } = renderWithUser(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={makeInstallmentPurchase({ title: "Laptop" }) as any}
      />,
    );
    const title = screen.getByLabelText("Title");
    await user.clear(title);
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(title).toHaveAttribute("aria-invalid", "true"));
    expect(update.mutate).not.toHaveBeenCalled();
    expect(reschedule.mutate).not.toHaveBeenCalled();
  });

  it("blocks saving an edited purchase with a zero total", async () => {
    const { user } = renderWithUser(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={
          makeInstallmentPurchase({ title: "Laptop", totalAmount: 1200, numInstallments: 3 }) as any
        }
      />,
    );
    const amount = screen.getByLabelText(/Total amount/);
    await user.clear(amount);
    await user.type(amount, "0");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(amount).toHaveAttribute("aria-invalid", "true"));
    expect(update.mutate).not.toHaveBeenCalled();
  });
});
