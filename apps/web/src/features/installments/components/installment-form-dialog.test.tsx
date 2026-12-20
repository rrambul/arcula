import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { InstallmentFormDialog } from "./installment-form-dialog";
import { makeInstallmentPurchase } from "@/test-utils";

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
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel without submitting", () => {
    const onOpenChange = vi.fn();
    render(<InstallmentFormDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(create.mutate).not.toHaveBeenCalled();
  });

  const markPaidBox = () => screen.queryByLabelText(/already paid/i);

  it("offers a pre-checked 'mark as paid' checkbox for a backdated first date", () => {
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    const past = new Date();
    past.setMonth(past.getMonth() - 3);
    fireEvent.change(screen.getByLabelText("First installment date"), {
      target: { value: past.toISOString().slice(0, 10) },
    });
    expect(markPaidBox()).toBeInTheDocument();
    expect(markPaidBox()).toBeChecked();
  });

  it("hides the 'mark as paid' checkbox when every installment is in the future", () => {
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    const future = new Date();
    future.setMonth(future.getMonth() + 3);
    fireEvent.change(screen.getByLabelText("First installment date"), {
      target: { value: future.toISOString().slice(0, 10) },
    });
    expect(markPaidBox()).not.toBeInTheDocument();
  });

  it("drops the 'mark as paid' offer once the purchase is only planned", () => {
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    const past = new Date();
    past.setMonth(past.getMonth() - 3);
    fireEvent.change(screen.getByLabelText("First installment date"), {
      target: { value: past.toISOString().slice(0, 10) },
    });
    expect(markPaidBox()).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/haven't bought this yet/i));

    expect(markPaidBox()).not.toBeInTheDocument();
  });

  it("sends the planned flag when the purchase hasn't been made yet", async () => {
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Title/), { target: { value: "Sofa" } });
    const amount = screen.getByLabelText<HTMLInputElement>(/Total amount/);
    fireEvent.change(amount, { target: { value: "900" } });
    fireEvent.change(screen.getByLabelText(/Category/), {
      target: { value: "11111111-1111-4111-8111-111111111111" },
    });
    fireEvent.click(screen.getByLabelText(/haven't bought this yet/i));
    fireEvent.submit(amount.closest("form")!);

    await waitFor(() =>
      expect(create.mutate).toHaveBeenCalledWith(
        expect.objectContaining({ isPlanned: true }),
        expect.anything(),
      ),
    );
  });

  it("allows editing the total amount and submits the new value", async () => {
    render(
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

    fireEvent.change(amount, { target: { value: "2400" } });
    fireEvent.submit(amount.closest("form")!);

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
    render(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={
          makeInstallmentPurchase({ title: "Laptop", totalAmount: 1200, numInstallments: 3 }) as any
        }
      />,
    );
    const title = screen.getByLabelText<HTMLInputElement>(/Title/);
    fireEvent.change(screen.getByLabelText("First installment date"), { target: { value: "" } });
    fireEvent.change(title, { target: { value: "Gaming laptop" } });
    fireEvent.submit(title.closest("form")!);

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
    render(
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

    fireEvent.change(count, { target: { value: "6" } });
    fireEvent.submit(count.closest("form")!);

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
    render(
      <InstallmentFormDialog
        open
        onOpenChange={onOpenChange}
        purchase={
          makeInstallmentPurchase({ title: "Laptop", totalAmount: 1200, numInstallments: 3 }) as any
        }
      />,
    );
    const count = screen.getByLabelText<HTMLInputElement>(/Number of installments/);
    fireEvent.change(count, { target: { value: "6" } });
    fireEvent.submit(count.closest("form")!);

    await waitFor(() => expect(reschedule.mutate).toHaveBeenCalled());
    // The global MutationCache handler shows the one error toast.
    expect(toast.error).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("previews the last installment clamped to the end of a shorter month", async () => {
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Total amount/), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText(/Number of installments/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("First installment date"), {
      target: { value: "2026-01-31" },
    });

    // Jan 31 + 1 month is Feb 28, as the generated parcela will be, not Mar 3.
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("28/02/2026"));
  });

  it("previews the last parcela when the total does not split evenly", async () => {
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Total amount/), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText(/Number of installments/), { target: { value: "3" } });

    // Two parcelas of R$ 333,33 and a last one of R$ 333,34, as the API generates them.
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/3x R\$\s?333,33/));
    expect(screen.getByRole("status")).toHaveTextContent(/last R\$\s?333,34/);
  });

  it("does not mention the last parcela when every parcela is the same", async () => {
    render(<InstallmentFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Total amount/), { target: { value: "1200" } });
    fireEvent.change(screen.getByLabelText(/Number of installments/), { target: { value: "3" } });

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/3x R\$\s?400,00/));
    expect(screen.getByRole("status")).not.toHaveTextContent(/last/);
  });

  it("blocks saving an edited purchase with an empty title", async () => {
    render(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={makeInstallmentPurchase({ title: "Laptop" }) as any}
      />,
    );
    const title = screen.getByLabelText("Title");
    fireEvent.change(title, { target: { value: "" } });
    fireEvent.submit(title.closest("form")!);

    await waitFor(() => expect(title).toHaveAttribute("aria-invalid", "true"));
    expect(update.mutate).not.toHaveBeenCalled();
    expect(reschedule.mutate).not.toHaveBeenCalled();
  });

  it("blocks saving an edited purchase with a zero total", async () => {
    render(
      <InstallmentFormDialog
        open
        onOpenChange={vi.fn()}
        purchase={
          makeInstallmentPurchase({ title: "Laptop", totalAmount: 1200, numInstallments: 3 }) as any
        }
      />,
    );
    const amount = screen.getByLabelText(/Total amount/);
    fireEvent.change(amount, { target: { value: "0" } });
    fireEvent.submit(amount.closest("form")!);

    await waitFor(() => expect(amount).toHaveAttribute("aria-invalid", "true"));
    expect(update.mutate).not.toHaveBeenCalled();
  });
});
