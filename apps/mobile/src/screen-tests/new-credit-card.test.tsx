import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Alert } from "react-native";
import {
  makeCreditCard,
  renderWithProviders,
  useMutationStub,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: vi.fn(() => ({})),
}));
vi.mock("@/api/use-finances", () => ({
  useCreateCreditCard: vi.fn(),
  useUpdateCreditCard: vi.fn(),
  useDeleteCreditCard: vi.fn(),
  useCreditCardForEdit: vi.fn(),
}));
import { useLocalSearchParams } from "expo-router";
import {
  useCreateCreditCard,
  useCreditCardForEdit,
  useDeleteCreditCard,
  useUpdateCreditCard,
} from "@/api/use-finances";
import CreditCardFormScreen from "../app/new-credit-card";

/** Opens the screen in edit mode for `card` (id "c1"), already loaded. */
function editCard(card = makeCreditCard({ id: "c1" })) {
  vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
  vi.mocked(useCreditCardForEdit).mockReturnValue(useQueryStub(card) as never);
}

const create = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({});
  vi.mocked(useCreateCreditCard).mockReturnValue(create as never);
  vi.mocked(useUpdateCreditCard).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteCreditCard).mockReturnValue(useMutationStub() as never);
  // Not editing: the hook is disabled and holds no card.
  vi.mocked(useCreditCardForEdit).mockReturnValue(useQueryStub(undefined) as never);
});

describe("CreditCardFormScreen", () => {
  it("renders the create form", () => {
    renderWithProviders(<CreditCardFormScreen />);
    expect(screen.getByText("New card")).toBeTruthy();
    expect(screen.getByText("Add card")).toBeTruthy();
  });

  it("submits a new credit card", () => {
    renderWithProviders(<CreditCardFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Nubank"), { target: { value: "Nubank" } });
    fireEvent.change(screen.getByPlaceholderText("0,00"), { target: { value: "5000" } });
    fireEvent.change(screen.getByPlaceholderText("10"), { target: { value: "10" } });
    fireEvent.change(screen.getByPlaceholderText("17"), { target: { value: "17" } });
    fireEvent.click(screen.getByText("Add card"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Nubank",
        creditLimit: 5000,
        closingDay: 10,
        dueDay: 17,
      }),
    );
  });

  it("renders edit mode with a delete action", () => {
    editCard();
    renderWithProviders(<CreditCardFormScreen />);
    expect(screen.getByText("Edit card")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();
    expect(screen.getByText("Delete card")).toBeTruthy();
  });

  it("shows an error message when creating fails", async () => {
    vi.mocked(useCreateCreditCard).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("save boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<CreditCardFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Nubank"), { target: { value: "Nubank" } });
    fireEvent.change(screen.getByPlaceholderText("0,00"), { target: { value: "5000" } });
    fireEvent.change(screen.getByPlaceholderText("10"), { target: { value: "10" } });
    fireEvent.change(screen.getByPlaceholderText("17"), { target: { value: "17" } });
    fireEvent.click(screen.getByText("Add card"));
    await waitFor(() => expect(screen.getByText("save boom")).toBeTruthy());
  });

  it("saves changes through update in edit mode", async () => {
    editCard(makeCreditCard({ id: "c1", name: "Inter" }));
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateCreditCard).mockReturnValue(update as never);
    renderWithProviders(<CreditCardFormScreen />);
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ id: "c1", input: expect.objectContaining({ name: "Inter" }) }),
      ),
    );
  });

  it("deletes a card after confirmation", async () => {
    editCard();
    const remove = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useDeleteCreditCard).mockReturnValue(remove as never);
    vi.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === "Delete")?.onPress?.();
    });
    renderWithProviders(<CreditCardFormScreen />);
    fireEvent.click(screen.getByText("Delete card"));
    await waitFor(() => expect(remove.mutateAsync).toHaveBeenCalledWith("c1"));
  });

  it("shows a loading state, not a blank form, while the card loads", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
    vi.mocked(useCreditCardForEdit).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<CreditCardFormScreen />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    expect(screen.queryByPlaceholderText("e.g. Nubank")).toBeNull();
    expect(useCreditCardForEdit).toHaveBeenCalledWith("c1");
  });

  it("fills the form once the card arrives", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateCreditCard).mockReturnValue(update as never);
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
    vi.mocked(useCreditCardForEdit).mockReturnValue(useQueryLoadingStub() as never);
    const { rerender } = renderWithProviders(<CreditCardFormScreen />);

    vi.mocked(useCreditCardForEdit).mockReturnValue(
      useQueryStub(makeCreditCard({ id: "c1", name: "Inter", creditLimit: 3000 })) as never,
    );
    rerender(<CreditCardFormScreen />);
    expect(screen.getByDisplayValue("Inter")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith({
        id: "c1",
        input: expect.objectContaining({ name: "Inter", creditLimit: 3000 }),
      }),
    );
  });

  it("says so when the card no longer exists", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "c1" });
    vi.mocked(useCreditCardForEdit).mockReturnValue(useQueryStub(null) as never);
    renderWithProviders(<CreditCardFormScreen />);
    expect(screen.getByText(/couldn't be found/)).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
  });

  it("saves a pt-BR credit limit with thousands dots", () => {
    renderWithProviders(<CreditCardFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Nubank"), { target: { value: "Nubank" } });
    fireEvent.change(screen.getByPlaceholderText("0,00"), { target: { value: "5.000" } });
    fireEvent.change(screen.getByPlaceholderText("10"), { target: { value: "10" } });
    fireEvent.change(screen.getByPlaceholderText("17"), { target: { value: "17" } });
    fireEvent.click(screen.getByText("Add card"));
    expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ creditLimit: 5000 }));
  });
});
