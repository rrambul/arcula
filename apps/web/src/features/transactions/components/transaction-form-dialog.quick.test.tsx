import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { makeCategory } from "@/test-utils";

type User = ReturnType<typeof userEvent.setup>;

vi.mock("@/features/ai-status", () => ({
  useAiStatus: () => ({ data: { enabled: true, vision: true } }),
}));

const { create, suggest, food, transport, salary } = vi.hoisted(() => ({
  create: { mutate: vi.fn(), isPending: false },
  suggest: { mutate: vi.fn(), isPending: false },
  food: "11111111-1111-1111-1111-111111111111",
  transport: "33333333-3333-4333-8333-333333333333",
  salary: "44444444-4444-4444-8444-444444444444",
}));

vi.mock("../api/use-transactions", () => ({
  useCreateTransaction: () => create,
  useUpdateTransaction: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("../api/use-suggest-category", () => ({ useSuggestCategory: () => suggest }));
vi.mock("../api/use-scan-receipt", () => ({
  useScanReceipt: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/features/categories", () => ({
  useCategories: () => ({
    data: [
      makeCategory({ id: food, name: "Food", type: "EXPENSE" as never }),
      makeCategory({ id: transport, name: "Transport", type: "EXPENSE" as never }),
      makeCategory({ id: salary, name: "Salary", type: "RECEIVABLE" as never }),
    ],
  }),
}));
vi.mock("@/features/funds", () => ({ useFunds: () => ({ data: [] }) }));
vi.mock("@/features/credit-cards", () => ({ useCreditCards: () => ({ data: [] }) }));

const LAST_CATEGORY_KEY = "arcula:user:transactions:last-category";

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  // Only the clock: user-event keeps its real timers.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 5, 10, 15, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

const status = () => screen.getByLabelText<HTMLSelectElement>("Status");

async function setDate(user: User, value: string) {
  await user.clear(screen.getByLabelText("Date"));
  await user.type(screen.getByLabelText("Date"), value);
}

describe("TransactionFormDialog — quick add", () => {
  it("shows only amount, title, category and date, with the rest under More details", () => {
    render(<TransactionFormDialog open onOpenChange={vi.fn()} quick />);
    for (const label of ["Amount", "Title", "Category", "Date"]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    for (const label of ["Status", "Description", "Tags", "Repeat this transaction"]) {
      expect(screen.queryByLabelText(label)).not.toBeInTheDocument();
    }
    // Closed, the toggle names the status the transaction will be saved with.
    const toggle = screen.getByRole("button", { name: /More details/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveTextContent("Paid");
    // The receipt scan stays.
    expect(screen.getByRole("button", { name: /scan receipt/i })).toBeInTheDocument();
  });

  it("unfolds the other fields on demand, and folds them again", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} quick />);
    await user.click(screen.getByRole("button", { name: /More details/ }));
    const toggle = screen.getByRole("button", { name: "Fewer details" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAttribute("aria-controls", "transaction-form-details");
    expect(screen.getByLabelText("Tags")).toBeInTheDocument();
    expect(status().value).toBe("PAID");
    await user.click(toggle);
    expect(screen.queryByLabelText("Tags")).not.toBeInTheDocument();
  });

  it("saves from the four fields, paid because it is dated today", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} quick />);
    await user.type(screen.getByLabelText("Amount"), "12");
    await user.type(screen.getByLabelText("Title"), "Coffee");
    await user.selectOptions(screen.getByLabelText("Category"), food);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalledTimes(1));
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({
      title: "Coffee",
      amount: 12,
      categoryId: food,
      status: "PAID",
      date: new Date("2026-06-10"),
      tags: [],
      creditCardId: null,
      recurrenceFrequency: null,
    });
  });

  it("unfolds the details when one of them fails validation", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} quick />);
    await user.type(screen.getByLabelText("Amount"), "12");
    await user.type(screen.getByLabelText("Title"), "Coffee");
    await user.selectOptions(screen.getByLabelText("Category"), food);
    await user.click(screen.getByRole("button", { name: /More details/ }));
    await user.click(screen.getByLabelText("Description"));
    await user.paste("x".repeat(501));
    await user.click(screen.getByRole("button", { name: "Fewer details" }));
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByLabelText("Description")).toBeInTheDocument();
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("opens with every field when it is not quick add", () => {
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Fewer details" })).toBeInTheDocument();
    expect(screen.getByLabelText("Tags")).toBeInTheDocument();
  });
});

describe("TransactionFormDialog — status from the date", () => {
  it("starts paid today, planned for a later date, and paid again for an earlier one", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    expect(status().value).toBe("PAID");
    await setDate(user, "2026-06-11");
    expect(status().value).toBe("PLANNED");
    await setDate(user, "2026-06-01");
    expect(status().value).toBe("PAID");
  });

  it("follows the type: income dated today starts received", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("radio", { name: "Income" }));
    expect(status().value).toBe("RECEIVED");
  });

  it("stops following the date once the user picks a status", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    await user.selectOptions(status(), "PLANNED");
    await setDate(user, "2026-06-01");
    expect(status().value).toBe("PLANNED");
  });

  it("keeps a prefilled status whatever the date", () => {
    render(
      <TransactionFormDialog
        open
        onOpenChange={vi.fn()}
        prefill={{ title: "Chair", amount: 900, date: "2026-06-01", status: "PLANNED" as never }}
      />,
    );
    expect(status().value).toBe("PLANNED");
  });

  it("starts a month viewed in the future on its 1st, planned", () => {
    render(<TransactionFormDialog open onOpenChange={vi.fn()} defaultMonth="2026-08" />);
    expect(screen.getByLabelText("Date")).toHaveValue("2026-08-01");
    expect(status().value).toBe("PLANNED");
  });
});

describe("TransactionFormDialog — last category", () => {
  it("starts on the category last used for the type", async () => {
    localStorage.setItem(LAST_CATEGORY_KEY, JSON.stringify({ EXPENSE: transport }));
    render(<TransactionFormDialog open onOpenChange={vi.fn()} quick />);
    await waitFor(() => expect(screen.getByLabelText("Category")).toHaveValue(transport));
  });

  it("switches to the other type's last category, and leaves it blank without one", async () => {
    const user = userEvent.setup();
    localStorage.setItem(LAST_CATEGORY_KEY, JSON.stringify({ RECEIVABLE: salary }));
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByLabelText("Category")).toHaveValue("");
    await user.click(screen.getByRole("radio", { name: "Income" }));
    await waitFor(() => expect(screen.getByLabelText("Category")).toHaveValue(salary));
  });

  it("remembers the category of a transaction once it is created", async () => {
    const user = userEvent.setup();
    create.mutate.mockImplementationOnce((_payload: unknown, opts?: { onSuccess?: () => void }) =>
      opts?.onSuccess?.(),
    );
    render(<TransactionFormDialog open onOpenChange={vi.fn()} quick />);
    await user.type(screen.getByLabelText("Amount"), "30");
    await user.type(screen.getByLabelText("Title"), "Bus");
    await user.selectOptions(screen.getByLabelText("Category"), transport);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem(LAST_CATEGORY_KEY) ?? "{}")).toEqual({
        EXPENSE: transport,
      }),
    );
  });

  it("still offers the AI suggestion over a prefilled category", async () => {
    const user = userEvent.setup();
    localStorage.setItem(LAST_CATEGORY_KEY, JSON.stringify({ EXPENSE: transport }));
    suggest.mutate.mockImplementation(
      (_input: unknown, opts: { onSuccess: (r: unknown) => void }) =>
        opts.onSuccess({ categoryId: food, categoryName: "Food" }),
    );
    render(<TransactionFormDialog open onOpenChange={vi.fn()} quick />);
    await waitFor(() => expect(screen.getByLabelText("Category")).toHaveValue(transport));
    await user.type(screen.getByLabelText("Title"), "Restaurant");
    await user.tab();
    await user.click(await screen.findByRole("button", { name: /Suggested: Food/i }));
    expect(screen.getByLabelText("Category")).toHaveValue(food);
  });

  it("asks for no suggestion once the user picked a category", async () => {
    const user = userEvent.setup();
    localStorage.setItem(LAST_CATEGORY_KEY, JSON.stringify({ EXPENSE: transport }));
    render(<TransactionFormDialog open onOpenChange={vi.fn()} quick />);
    await user.selectOptions(screen.getByLabelText("Category"), food);
    await user.type(screen.getByLabelText("Title"), "Restaurant");
    await user.tab();
    expect(suggest.mutate).not.toHaveBeenCalled();
  });
});
