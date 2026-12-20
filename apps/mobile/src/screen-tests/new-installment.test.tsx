import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { CategoryType } from "@arcula/shared-types";
import {
  makeCategory,
  makeCreditCard,
  makeFund,
  makeInstallmentPurchase,
  renderWithProviders,
  useQueryErrorStub,
  useQueryLoadingStub,
  useQueryStub,
} from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: vi.fn(() => ({})),
}));
vi.mock("@/api/use-finances", () => ({
  useCategories: vi.fn(),
  useCreditCards: vi.fn(),
  useFunds: vi.fn(),
  useCreateInstallmentPurchase: vi.fn(),
  useDeleteInstallmentPurchase: vi.fn(),
  useInstallmentPurchaseForEdit: vi.fn(),
}));
import { useLocalSearchParams } from "expo-router";
import {
  useCategories,
  useCreateInstallmentPurchase,
  useCreditCards,
  useDeleteInstallmentPurchase,
  useFunds,
  useInstallmentPurchaseForEdit,
} from "@/api/use-finances";
import InstallmentFormScreen from "../app/new-installment";

const create = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
const remove = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({});
  vi.mocked(useCategories).mockReturnValue(
    useQueryStub([
      makeCategory({ id: "cat-exp", name: "Electronics", type: CategoryType.EXPENSE }),
    ]) as never,
  );
  vi.mocked(useCreditCards).mockReturnValue(
    useQueryStub([makeCreditCard({ id: "card-1", name: "Nubank" })]) as never,
  );
  vi.mocked(useFunds).mockReturnValue(
    useQueryStub([makeFund({ id: "fund-1", name: "Travel" })]) as never,
  );
  vi.mocked(useCreateInstallmentPurchase).mockReturnValue(create as never);
  vi.mocked(useDeleteInstallmentPurchase).mockReturnValue(remove as never);
  // Not editing: the hook is disabled and holds no purchase.
  vi.mocked(useInstallmentPurchaseForEdit).mockReturnValue(useQueryStub(undefined) as never);
});

describe("InstallmentFormScreen", () => {
  it("renders the create form", () => {
    renderWithProviders(<InstallmentFormScreen />);
    expect(screen.getByText("New installment")).toBeTruthy();
    expect(screen.getByText("Add installment")).toBeTruthy();
    expect(screen.getByText("Electronics")).toBeTruthy();
    expect(screen.getByText("Mark past months as paid")).toBeTruthy();
    expect(screen.getByText("Credit card")).toBeTruthy();
    expect(screen.getByText("Fund")).toBeTruthy();
  });

  it("submits a new installment purchase with the new fields", () => {
    renderWithProviders(<InstallmentFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. iPhone"), {
      target: { value: "iPhone 15" },
    });
    fireEvent.change(screen.getByPlaceholderText("Optional"), { target: { value: "Pro Max" } });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "6000" } });
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "10" } });
    fireEvent.click(screen.getByText("Electronics"));
    fireEvent.click(screen.getByText("Nubank"));
    fireEvent.click(screen.getByText("Add installment"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "iPhone 15",
        description: "Pro Max",
        totalAmount: 6000,
        numInstallments: 10,
        categoryId: "cat-exp",
        creditCardId: "card-1",
      }),
    );
  });

  it("shows a live preview with the per-installment amount", () => {
    renderWithProviders(<InstallmentFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "6000" } });
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "10" } });
    // 6000 / 10 = 600 per installment
    expect(screen.getByText(/10x of/)).toBeTruthy();
    expect(screen.getByText(/Last installment:/)).toBeTruthy();
  });

  it("does not submit without a category selected", () => {
    renderWithProviders(<InstallmentFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. iPhone"), {
      target: { value: "iPhone 15" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "6000" } });
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "10" } });
    fireEvent.click(screen.getByText("Add installment"));
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });

  it("shows edit mode with read-only details and a delete action", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "inst-1" });
    vi.mocked(useInstallmentPurchaseForEdit).mockReturnValue(
      useQueryStub(makeInstallmentPurchase({ id: "inst-1" })) as never,
    );
    renderWithProviders(<InstallmentFormScreen />);
    // Edit mode (id param) renders the edit title and a delete action.
    expect(screen.getByText("Edit installment")).toBeTruthy();
    expect(screen.getByText("Delete installment")).toBeTruthy();
    // The create-only "Add installment" button is not shown in edit mode.
    expect(screen.queryByText("Add installment")).toBeNull();
    expect(useInstallmentPurchaseForEdit).toHaveBeenCalledWith("inst-1");
  });

  it("prefills installment details from the loaded purchase", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "inst-1" });
    const purchase = makeInstallmentPurchase({
      id: "inst-1",
      title: "MacBook",
      numInstallments: 12,
      totalAmount: 12000,
    });
    vi.mocked(useInstallmentPurchaseForEdit).mockReturnValue(useQueryStub(purchase) as never);
    renderWithProviders(<InstallmentFormScreen />);
    expect(screen.getByText("MacBook")).toBeTruthy();
    expect(screen.getByText("Delete installment")).toBeTruthy();
  });

  it('shows a loading state, not "not found", while the purchase loads', () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "inst-1" });
    vi.mocked(useInstallmentPurchaseForEdit).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<InstallmentFormScreen />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(screen.queryByText("Installment not found.")).toBeNull();
    expect(screen.queryByText("Delete installment")).toBeNull();
  });

  it("offers a retry when the purchase fails to load", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "inst-1" });
    const failed = useQueryErrorStub();
    vi.mocked(useInstallmentPurchaseForEdit).mockReturnValue(failed as never);
    renderWithProviders(<InstallmentFormScreen />);
    expect(screen.getByText("Couldn't load this item.")).toBeTruthy();
    fireEvent.click(screen.getByText("Retry"));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("says so when the purchase no longer exists", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "inst-1" });
    vi.mocked(useInstallmentPurchaseForEdit).mockReturnValue(useQueryStub(null) as never);
    renderWithProviders(<InstallmentFormScreen />);
    expect(screen.getByText("Installment not found.")).toBeTruthy();
  });

  it("shows a translated error and does not save when the first date is not a real date", () => {
    renderWithProviders(<InstallmentFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. iPhone"), {
      target: { value: "iPhone 15" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "6000" } });
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "10" } });
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2026-13-45" },
    });
    fireEvent.click(screen.getByText("Electronics"));
    fireEvent.click(screen.getByText("Add installment"));
    expect(screen.getByText("Enter a valid date (YYYY-MM-DD).")).toBeTruthy();
    expect(screen.queryByText("Invalid time value")).toBeNull();
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });

  it("saves a pt-BR total with thousands dots", () => {
    renderWithProviders(<InstallmentFormScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. iPhone"), {
      target: { value: "iPhone 15" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "6.000,00" } });
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "10" } });
    fireEvent.click(screen.getByText("Electronics"));
    fireEvent.click(screen.getByText("Add installment"));
    expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ totalAmount: 6000 }));
  });
});
