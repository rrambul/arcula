import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { makeTransaction, makeCategory } from "@/test-utils";

type User = ReturnType<typeof userEvent.setup>;

// Vision on, so the receipt scan button shows.
vi.mock("@/features/ai-status", () => ({
  useAiStatus: () => ({ data: { enabled: true, vision: true } }),
}));

const { create, update, suggest, catId, cardId, cards } = vi.hoisted(() => ({
  create: { mutate: vi.fn(), isPending: false },
  update: { mutate: vi.fn(), isPending: false },
  suggest: { mutate: vi.fn(), isPending: false },
  catId: "11111111-1111-1111-1111-111111111111",
  cardId: "22222222-2222-4222-8222-222222222222",
  cards: { data: [] as { id: string; name: string }[] },
}));

vi.mock("../api/use-transactions", () => ({
  useCreateTransaction: () => create,
  useUpdateTransaction: () => update,
}));
vi.mock("../api/use-suggest-category", () => ({
  useSuggestCategory: () => suggest,
}));
vi.mock("../api/use-scan-receipt", () => ({
  useScanReceipt: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/features/categories", () => ({
  useCategories: () => ({
    data: [makeCategory({ id: catId, name: "Food", type: "EXPENSE" as never })],
  }),
}));
vi.mock("@/features/funds", () => ({
  useFunds: () => ({ data: [] }),
}));
vi.mock("@/features/credit-cards", () => ({
  useCreditCards: () => cards,
}));

describe("TransactionFormDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cards.data = [];
  });

  it("renders the create title with an empty form", () => {
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("New transaction")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("");
    // The amount starts blank, not as a 0 to delete first.
    expect(screen.getByLabelText("Amount")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
  });

  it("prefills the form when editing an existing transaction", () => {
    render(
      <TransactionFormDialog
        open
        onOpenChange={vi.fn()}
        transaction={makeTransaction({ title: "Groceries" })}
      />,
    );
    expect(screen.getByText("Edit transaction")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Groceries");
    expect(screen.getByRole("button", { name: "Update" })).toBeInTheDocument();
  });

  it("blocks submit and flags the title when it is empty", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("asks for an amount when it is left blank", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Title"), "Supermarket");
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("Enter an amount greater than zero")).toBeInTheDocument();
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("puts the type first, as two choices", () => {
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    const group = screen.getByRole("radiogroup", { name: "Type" });
    expect(screen.getByRole("radio", { name: "Expense" })).toHaveAttribute("aria-checked", "true");
    // It comes before the title in the form.
    expect(
      group.compareDocumentPosition(screen.getByLabelText("Title")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("warns that an investment wrote the row, and links to Investments", () => {
    render(
      <TransactionFormDialog
        open
        onOpenChange={vi.fn()}
        transaction={makeTransaction({
          title: "Aporte Tesouro Selic",
          investmentMovementId: "m-1",
        })}
      />,
    );
    expect(screen.getByRole("note")).toHaveTextContent("An investment created this transaction");
    expect(screen.getByRole("link", { name: "Open Investments" })).toHaveAttribute(
      "href",
      "/investments",
    );
  });

  it("closes via Cancel without submitting", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<TransactionFormDialog open onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("reveals recurrence options when 'repeat' is toggled", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByLabelText("Repeat this transaction"));
    expect(screen.getByLabelText("Frequency")).toBeInTheDocument();
  });

  it("offers an AI category suggestion and applies it", async () => {
    const user = userEvent.setup();
    suggest.mutate.mockImplementation(
      (_input: unknown, opts: { onSuccess: (r: unknown) => void }) =>
        opts.onSuccess({ categoryId: catId, categoryName: "Food" }),
    );
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    const title = screen.getByLabelText("Title");
    await user.type(title, "Restaurant");
    // Tabbing away blurs the title, which asks for the suggestion.
    await user.tab();
    await user.click(await screen.findByRole("button", { name: /Suggested: Food/i }));
    expect(screen.getByLabelText("Category")).toHaveValue(catId);
  });
});

describe("TransactionFormDialog submission", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cards.data = [];
  });

  const submit = (user: User, name = "Create") => user.click(screen.getByRole("button", { name }));

  async function fillNewTransaction(user: User) {
    await user.type(screen.getByLabelText("Title"), "Supermarket");
    await user.type(screen.getByLabelText("Amount"), "43");
    await user.selectOptions(screen.getByLabelText("Category"), catId);
    await user.clear(screen.getByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), "2026-07-15");
  }

  // The date typed is past, so the status the form starts with is paid.
  it("creates with the typed fields, split tags and a null recurrence while repeat is off", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await fillNewTransaction(user);
    await user.type(screen.getByLabelText("Tags"), "groceries, work");
    await submit(user);
    await waitFor(() => expect(create.mutate).toHaveBeenCalledTimes(1));
    expect(create.mutate.mock.calls[0]![0]).toEqual({
      title: "Supermarket",
      amount: 43,
      type: "EXPENSE",
      status: "PAID",
      categoryId: catId,
      date: new Date("2026-07-15"),
      description: null,
      creditCardId: null,
      fundId: null,
      tags: ["groceries", "work"],
      recurrenceEndDate: null,
      recurrenceFrequency: null,
    });
  });

  it("falls back to a monthly recurrence when repeat is on but the frequency was never touched", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await fillNewTransaction(user);
    await user.click(screen.getByLabelText("Repeat this transaction"));
    await user.type(screen.getByLabelText("Repeat until"), "2026-12-31");
    await submit(user);
    await waitFor(() => expect(create.mutate).toHaveBeenCalledTimes(1));
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({
      recurrenceFrequency: "MONTHLY",
      recurrenceEndDate: new Date("2026-12-31"),
    });
  });

  it("keeps a yearly frequency the user picked instead of overwriting it with the default", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await fillNewTransaction(user);
    await user.click(screen.getByLabelText("Repeat this transaction"));
    await user.selectOptions(screen.getByLabelText("Frequency"), "YEARLY");
    await submit(user);
    await waitFor(() => expect(create.mutate).toHaveBeenCalledTimes(1));
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ recurrenceFrequency: "YEARLY" });
  });

  it("drops the recurrence again when repeat is toggled back off after a date was chosen", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await fillNewTransaction(user);
    const repeat = screen.getByLabelText("Repeat this transaction");
    await user.click(repeat);
    await user.type(screen.getByLabelText("Repeat until"), "2026-12-31");
    await user.click(repeat);
    await submit(user);
    await waitFor(() => expect(create.mutate).toHaveBeenCalledTimes(1));
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({
      recurrenceFrequency: null,
      recurrenceEndDate: null,
    });
  });

  it("updates by id — and never creates — when editing an existing transaction", async () => {
    const user = userEvent.setup();
    render(
      <TransactionFormDialog
        open
        onOpenChange={vi.fn()}
        transaction={makeTransaction({
          id: "3f4b8c0e-1111-4c2d-9f1a-aaaaaaaaaaaa",
          title: "Groceries",
          amount: 150,
          date: "2026-06-01",
          categoryId: catId,
          tags: ["market"],
        })}
      />,
    );
    await user.type(screen.getByLabelText("Title"), " (weekly)");
    // The stored amount shows with two decimals.
    expect(screen.getByLabelText("Amount")).toHaveValue("150.00");
    await user.clear(screen.getByLabelText("Amount"));
    await user.type(screen.getByLabelText("Amount"), "175");
    await submit(user, "Update");
    await waitFor(() => expect(update.mutate).toHaveBeenCalledTimes(1));
    expect(update.mutate.mock.calls[0]![0]).toEqual({
      id: "3f4b8c0e-1111-4c2d-9f1a-aaaaaaaaaaaa",
      data: {
        title: "Groceries (weekly)",
        amount: 175,
        type: "EXPENSE",
        status: "PAID",
        categoryId: catId,
        date: new Date("2026-06-01"),
        description: null,
        creditCardId: null,
        fundId: null,
        tags: ["market"],
        recurrenceEndDate: null,
        recurrenceFrequency: null,
      },
    });
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("keeps a recurring transaction in its series when it is edited", async () => {
    const user = userEvent.setup();
    render(
      <TransactionFormDialog
        open
        onOpenChange={vi.fn()}
        transaction={makeTransaction({
          categoryId: catId,
          recurringGroupId: "group-1",
          recurrenceFrequency: "YEARLY" as never,
        })}
      />,
    );
    expect(screen.getByLabelText("Repeat this transaction")).toBeChecked();
    await submit(user, "Update");
    await waitFor(() => expect(update.mutate).toHaveBeenCalledTimes(1));
    expect(update.mutate.mock.calls[0]![0].data).toMatchObject({ recurrenceFrequency: "YEARLY" });
  });

  it("opens an older series row without a frequency as recurring too", async () => {
    const user = userEvent.setup();
    render(
      <TransactionFormDialog
        open
        onOpenChange={vi.fn()}
        transaction={makeTransaction({
          categoryId: catId,
          recurringGroupId: "group-1",
          recurrenceFrequency: null,
        })}
      />,
    );
    expect(screen.getByLabelText("Repeat this transaction")).toBeChecked();
    await submit(user, "Update");
    await waitFor(() => expect(update.mutate).toHaveBeenCalledTimes(1));
    expect(update.mutate.mock.calls[0]![0].data).toMatchObject({ recurrenceFrequency: "MONTHLY" });
  });

  it("makes a recurring transaction one-time only when repeat is turned off", async () => {
    const user = userEvent.setup();
    render(
      <TransactionFormDialog
        open
        onOpenChange={vi.fn()}
        transaction={makeTransaction({
          categoryId: catId,
          recurringGroupId: "group-1",
          recurrenceFrequency: "MONTHLY" as never,
        })}
      />,
    );
    await user.click(screen.getByLabelText("Repeat this transaction"));
    await submit(user, "Update");
    await waitFor(() => expect(update.mutate).toHaveBeenCalledTimes(1));
    expect(update.mutate.mock.calls[0]![0].data).toMatchObject({ recurrenceFrequency: null });
  });

  it("offers only the statuses the type can have, never overdue, and moves a done status across", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    const status = screen.getByLabelText<HTMLSelectElement>("Status");
    const options = () => Array.from(status.options).map((o) => o.value);

    expect(options()).toEqual(["PLANNED", "PAID"]);
    await user.selectOptions(status, "PAID");

    await user.click(screen.getByRole("radio", { name: "Income" }));
    expect(options()).toEqual(["PLANNED", "RECEIVED"]);
    expect(status.value).toBe("RECEIVED");
  });

  it("still shows overdue on a row that already is", () => {
    render(
      <TransactionFormDialog
        open
        onOpenChange={vi.fn()}
        transaction={makeTransaction({ categoryId: catId, status: "OVERDUE" as never })}
      />,
    );
    const status = screen.getByLabelText<HTMLSelectElement>("Status");
    expect(Array.from(status.options).map((o) => o.value)).toEqual(["PLANNED", "PAID", "OVERDUE"]);
    expect(status.value).toBe("OVERDUE");
  });

  it("puts a purchase on the card picked", async () => {
    const user = userEvent.setup();
    cards.data = [{ id: cardId, name: "Nubank" }];
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await fillNewTransaction(user);
    await user.selectOptions(screen.getByLabelText("Credit card"), cardId);
    await submit(user);
    await waitFor(() => expect(create.mutate).toHaveBeenCalledTimes(1));
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ creditCardId: cardId });
  });

  it("hides the card field for a user with no card", () => {
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.queryByLabelText("Credit card")).not.toBeInTheDocument();
  });

  it("reads an amount typed with a comma in Portuguese", async () => {
    const user = userEvent.setup();
    const { useLocale } = await import("next-intl");
    vi.mocked(useLocale).mockReturnValue("pt-BR");
    try {
      render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
      await fillNewTransaction(user);
      await user.clear(screen.getByLabelText("Amount"));
      await user.type(screen.getByLabelText("Amount"), "1.250,50");
      await submit(user);
      await waitFor(() => expect(create.mutate).toHaveBeenCalledTimes(1));
      expect(create.mutate.mock.calls[0]![0]).toMatchObject({ amount: 1250.5 });
    } finally {
      vi.mocked(useLocale).mockReturnValue("en");
    }
  });

  it("closes only once the create mutation reports success", async () => {
    const user = userEvent.setup();
    create.mutate.mockImplementationOnce((_payload: unknown, opts?: { onSuccess?: () => void }) =>
      opts?.onSuccess?.(),
    );
    const onOpenChange = vi.fn();
    render(<TransactionFormDialog open onOpenChange={onOpenChange} />);
    await fillNewTransaction(user);
    expect(onOpenChange).not.toHaveBeenCalled();
    await submit(user);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
