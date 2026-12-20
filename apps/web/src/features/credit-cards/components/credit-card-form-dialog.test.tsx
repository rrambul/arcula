import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CreditCardFormDialog } from "./credit-card-form-dialog";
import { makeCreditCard } from "@/test-utils";

const { create, update } = vi.hoisted(() => ({
  create: { mutate: vi.fn(), isPending: false },
  update: { mutate: vi.fn(), isPending: false },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("../api/use-credit-cards", () => ({
  useCreateCreditCard: () => create,
  useUpdateCreditCard: () => update,
}));

import { toast } from "sonner";

describe("CreditCardFormDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    create.isPending = false;
    update.isPending = false;
  });

  it("renders the create title with an empty form", () => {
    render(<CreditCardFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("New credit card")).toBeInTheDocument();
    expect(screen.getByLabelText("Card name")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
  });

  it("prefills the form when editing an existing card", () => {
    render(
      <CreditCardFormDialog
        open
        onOpenChange={vi.fn()}
        card={makeCreditCard({ name: "Nubank", brand: "Mastercard" })}
      />,
    );
    expect(screen.getByText("Edit credit card")).toBeInTheDocument();
    expect(screen.getByLabelText("Card name")).toHaveValue("Nubank");
    expect(screen.getByRole("button", { name: "Update" })).toBeInTheDocument();
  });

  it("blocks submit and flags the name when it is empty", async () => {
    render(<CreditCardFormDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Card name")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel without submitting", () => {
    const onOpenChange = vi.fn();
    render(<CreditCardFormDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("creates a card, toasts success, and closes on success", async () => {
    create.mutate.mockImplementation((_data, opts) => opts?.onSuccess?.());
    const onOpenChange = vi.fn();
    render(<CreditCardFormDialog open onOpenChange={onOpenChange} />);

    fireEvent.change(screen.getByLabelText("Card name"), { target: { value: "Itau" } });
    fireEvent.change(screen.getByLabelText(/Credit limit/), { target: { value: "1500" } });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ name: "Itau", creditLimit: 1500 });
    expect(toast.success).toHaveBeenCalledWith("Credit card created");
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(update.mutate).not.toHaveBeenCalled();
  });

  it("updates an existing card via the update mutation on submit", async () => {
    update.mutate.mockImplementation((_args, opts) => opts?.onSuccess?.());
    const onOpenChange = vi.fn();
    const card = makeCreditCard({ id: "card-9", name: "Nubank" });
    render(<CreditCardFormDialog open onOpenChange={onOpenChange} card={card} />);

    fireEvent.change(screen.getByLabelText("Card name"), {
      target: { value: "Nubank Ultravioleta" },
    });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
    expect(update.mutate.mock.calls[0]![0]).toMatchObject({
      id: "card-9",
      data: { name: "Nubank Ultravioleta" },
    });
    expect(toast.success).toHaveBeenCalledWith("Credit card updated");
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("submits the color chosen in the picker", async () => {
    create.mutate.mockImplementation((_data, opts) => opts?.onSuccess?.());
    render(<CreditCardFormDialog open onOpenChange={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Card name"), { target: { value: "Inter" } });
    fireEvent.change(screen.getByLabelText(/Credit limit/), { target: { value: "1000" } });
    // The ColorPicker exposes a native swatch (type=color) and a hex field; the
    // swatch is unambiguous and routes through the same onChange.
    fireEvent.change(document.querySelector('input[type="color"]')!, {
      target: { value: "#ff0000" },
    });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ color: "#ff0000" });
  });

  it("disables the submit button and shows a saving label while pending", () => {
    create.isPending = true;
    render(<CreditCardFormDialog open onOpenChange={vi.fn()} />);
    const submit = screen.getByRole("button", { name: "Saving..." });
    expect(submit).toBeDisabled();
  });
});
