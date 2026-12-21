import { describe, it, expect, vi, beforeEach } from "vitest";
// eslint-disable-next-line no-restricted-imports -- user-event cannot drive a native color input
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CreditCardFormDialog } from "./credit-card-form-dialog";
import { makeCreditCard, renderWithUser } from "@/test-utils";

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
    const { user } = renderWithUser(<CreditCardFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Card name")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel without submitting", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(<CreditCardFormDialog open onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("creates a card, toasts success, and closes on success", async () => {
    create.mutate.mockImplementation((_data, opts) => opts?.onSuccess?.());
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(<CreditCardFormDialog open onOpenChange={onOpenChange} />);

    await user.type(screen.getByLabelText("Card name"), "Itau");
    await user.clear(screen.getByLabelText(/Credit limit/));
    await user.type(screen.getByLabelText(/Credit limit/), "1500");
    await user.click(screen.getByRole("button", { name: "Create" }));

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
    const { user } = renderWithUser(
      <CreditCardFormDialog open onOpenChange={onOpenChange} card={card} />,
    );

    await user.type(screen.getByLabelText("Card name"), " Ultravioleta");
    await user.click(screen.getByRole("button", { name: "Update" }));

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
    const { user } = renderWithUser(<CreditCardFormDialog open onOpenChange={vi.fn()} />);

    await user.type(screen.getByLabelText("Card name"), "Inter");
    await user.clear(screen.getByLabelText(/Credit limit/));
    await user.type(screen.getByLabelText(/Credit limit/), "1000");
    // The ColorPicker exposes a native swatch (type=color) and a hex field; the
    // swatch is unambiguous and routes through the same onChange. user-event
    // cannot pick a color in a native swatch, so this one stays a fireEvent.
    fireEvent.change(screen.getByLabelText("Color", { selector: 'input[type="color"]' }), {
      target: { value: "#ff0000" },
    });
    await user.click(screen.getByRole("button", { name: "Create" }));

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
