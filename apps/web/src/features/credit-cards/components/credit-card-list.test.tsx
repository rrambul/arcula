import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { CreditCardList } from "./credit-card-list";
import {
  makeCreditCard,
  renderWithUser,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "@/test-utils";

const mockMutate = vi.fn();
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../api/use-credit-cards", () => ({
  useCreditCards: vi.fn(() => ({ data: [], isLoading: false, error: null, refetch: vi.fn() })),
  useCreditCardStatements: vi.fn(() => ({ data: [], isLoading: false, isError: false })),
  useCreateCreditCard: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useUpdateCreditCard: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useDeleteCreditCard: vi.fn(() => ({ mutate: mockMutate, isPending: false })),
}));

import { useCreditCards, useCreditCardStatements } from "../api/use-credit-cards";
import { toast } from "sonner";
import { useMonthStore } from "@/lib/stores/month-store";
const mockUseCreditCards = vi.mocked(useCreditCards);
const mockUseStatements = vi.mocked(useCreditCardStatements);

const mockCards = [
  makeCreditCard({
    name: "Nubank",
    brand: "Mastercard",
    creditLimit: 5000,
    closingDay: 5,
    dueDay: 15,
    color: "#820AD1",
  }),
  makeCreditCard({
    name: "Inter",
    brand: null,
    creditLimit: 3000,
    closingDay: 10,
    dueDay: 20,
    color: null,
  }),
];

/** Opens a menu by its trigger's name and returns the named entry in it. */
async function menuItem(user: UserEvent, trigger: string, label: string) {
  await user.click(screen.getByRole("button", { name: trigger }));
  return screen.getByRole("menuitem", { name: label });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockUseCreditCards.mockReturnValue(useQueryStub(mockCards) as any);
  mockUseStatements.mockReturnValue(useQueryStub([]) as any);
});

describe("CreditCardList", () => {
  it("shows loading state", () => {
    mockUseCreditCards.mockReturnValue(useQueryLoadingStub() as any);
    render(<CreditCardList />);
    expect(screen.getByText("Credit cards")).toBeInTheDocument();
  });

  it("keeps the header on a failed load and says so in plain words, with a retry", async () => {
    const stub = useQueryErrorStub("fail");
    mockUseCreditCards.mockReturnValue(stub as any);
    const { user } = renderWithUser(<CreditCardList />);
    expect(screen.getByRole("heading", { level: 1, name: "Credit cards" })).toBeInTheDocument();
    expect(screen.getByText("Couldn't load your credit cards.")).toBeInTheDocument();
    expect(screen.queryByText(/fail/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(stub.refetch).toHaveBeenCalled();
  });

  it("shows empty state when no cards", () => {
    mockUseCreditCards.mockReturnValue(useQueryStub([]) as any);
    render(<CreditCardList />);
    expect(screen.getByText("No credit cards yet")).toBeInTheDocument();
  });

  it("renders card names and brands", () => {
    render(<CreditCardList />);
    expect(screen.getByText("Nubank")).toBeInTheDocument();
    expect(screen.getByText("Mastercard")).toBeInTheDocument();
    expect(screen.getByText("Inter")).toBeInTheDocument();
  });

  it("displays credit limit, closing day, and due day", () => {
    render(<CreditCardList />);
    expect(screen.getByText("Closes on day 5")).toBeInTheDocument();
    expect(screen.getByText("Due on day 15")).toBeInTheDocument();
  });

  it("renders what the page puts under each card", () => {
    render(<CreditCardList renderCardDetails={(card) => <p>details of {card.name}</p>} />);
    expect(screen.getByText("details of Nubank")).toBeInTheDocument();
    expect(screen.getByText("details of Inter")).toBeInTheDocument();
  });

  it("shows Add card button", () => {
    render(<CreditCardList />);
    expect(screen.getByText("Add card")).toBeInTheDocument();
  });

  it("has an actions menu, always visible, for each card", () => {
    render(<CreditCardList />);
    expect(screen.getByRole("button", { name: "Actions for Nubank" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Actions for Inter" })).toBeInTheDocument();
  });

  it("opens delete confirmation when delete clicked", async () => {
    const { user } = renderWithUser(<CreditCardList />);
    await user.click(await menuItem(user, "Actions for Nubank", "Delete"));
    expect(screen.getByText("Delete credit card")).toBeInTheDocument();
    expect(screen.getByText(/Are you sure you want to delete/)).toBeInTheDocument();
  });

  it("renders color strip when card has color", () => {
    const { container } = render(<CreditCardList />);
    // No accessible handle: the strip is decorative and only carries an inline color.
    const colorStrip = container.querySelector('[style*="background-color"]');
    expect(colorStrip).toBeInTheDocument();
  });

  it("opens the create dialog from the Add card button", async () => {
    const { user } = renderWithUser(<CreditCardList />);
    expect(screen.queryByText("New credit card")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add card" }));
    expect(screen.getByText("New credit card")).toBeInTheDocument();
  });

  it("opens the edit dialog prefilled with the chosen card", async () => {
    const { user } = renderWithUser(<CreditCardList />);
    await user.click(await menuItem(user, "Actions for Nubank", "Edit"));
    expect(screen.getByText("Edit credit card")).toBeInTheDocument();
    expect(screen.getByLabelText("Card name")).toHaveValue("Nubank");
  });

  it("deletes the card when the confirmation is accepted", async () => {
    mockMutate.mockImplementation((_id, opts) => opts?.onSuccess?.());
    const { user } = renderWithUser(<CreditCardList />);

    await user.click(await menuItem(user, "Actions for Nubank", "Delete"));
    const confirmButtons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(confirmButtons[confirmButtons.length - 1]!); // dialog confirm

    expect(mockMutate).toHaveBeenCalledWith(mockCards[0]!.id, expect.any(Object));
    expect(toast.success).toHaveBeenCalledWith("Credit card deleted");
    // onSuccess clears the target, closing the dialog.
    expect(screen.queryByText("Delete credit card")).not.toBeInTheDocument();
  });

  it("asks for the statements closing in the selected month", () => {
    useMonthStore.setState({ picked: "2026-06" });
    render(<CreditCardList />);
    expect(mockUseStatements).toHaveBeenCalledWith("2026-06");
    expect(screen.getByRole("button", { name: "Previous month" })).toBeInTheDocument();
  });

  it("shows each card's statement and used limit under its tile", () => {
    mockUseStatements.mockReturnValue(
      useQueryStub([
        {
          creditCardId: mockCards[0]!.id,
          cycleStart: "2026-05-06",
          cycleEnd: "2026-06-05",
          dueDate: "2026-06-15",
          statementTotal: 450,
          statementPaid: 0,
          usedLimit: 1250,
          plannedPurchases: 0,
        },
      ]) as any,
    );
    render(<CreditCardList />);

    const nubank = screen.getByRole("article", { name: "Nubank" });
    expect(within(nubank).getByText("Statement")).toBeInTheDocument();
    expect(within(nubank).getByText("Limit used")).toBeInTheDocument();
    expect(within(nubank).getByRole("progressbar", { name: "Limit used" })).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    // A card the statements don't cover yet shows none.
    const inter = screen.getByRole("article", { name: "Inter" });
    expect(within(inter).queryByText("Statement")).not.toBeInTheDocument();
  });

  it("says so under each card when the statements fail to load", () => {
    mockUseStatements.mockReturnValue({ data: undefined, isLoading: false, isError: true } as any);
    render(<CreditCardList />);
    expect(screen.getAllByText("Couldn't load this card's statement.")).toHaveLength(2);
  });

  it("has no month selector before the first card", () => {
    mockUseCreditCards.mockReturnValue(useQueryStub([]) as any);
    render(<CreditCardList />);
    expect(screen.queryByRole("button", { name: "Previous month" })).not.toBeInTheDocument();
  });
});
