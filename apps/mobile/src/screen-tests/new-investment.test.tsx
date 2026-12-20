import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Alert } from "react-native";
import {
  makeInvestment,
  renderWithProviders,
  useMutationStub,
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
  useCreateInvestment: vi.fn(),
  useUpdateInvestment: vi.fn(),
  useDeleteInvestment: vi.fn(),
  useInvestmentForEdit: vi.fn(),
}));
import { useLocalSearchParams } from "expo-router";
import {
  useCreateInvestment,
  useDeleteInvestment,
  useInvestmentForEdit,
  useUpdateInvestment,
} from "@/api/use-finances";
import NewInvestmentScreen from "../app/new-investment";

/** Opens the screen in edit mode for `row` (id "i1"), already loaded. */
function editInvestment(row = makeInvestment({ id: "i1" })) {
  vi.mocked(useLocalSearchParams).mockReturnValue({ id: "i1" });
  vi.mocked(useInvestmentForEdit).mockReturnValue(useQueryStub(row) as never);
}

const create = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useLocalSearchParams).mockReturnValue({});
  vi.mocked(useCreateInvestment).mockReturnValue(create as never);
  vi.mocked(useUpdateInvestment).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteInvestment).mockReturnValue(useMutationStub() as never);
  // Not editing: the hook is disabled and holds no investment.
  vi.mocked(useInvestmentForEdit).mockReturnValue(useQueryStub(undefined) as never);
});

describe("NewInvestmentScreen", () => {
  it("renders the form with all investment type options", () => {
    renderWithProviders(<NewInvestmentScreen />);
    expect(screen.getByText("New investment")).toBeTruthy();
    expect(screen.getByText("Add investment")).toBeTruthy();
    expect(screen.getByText("Treasury")).toBeTruthy();
    expect(screen.getByText("Stocks")).toBeTruthy();
  });

  it("submits a new investment with the selected type", () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1000" } });
    fireEvent.click(screen.getByText("Stocks"));
    fireEvent.click(screen.getByText("Add investment"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "CDB", amount: 1000, type: "STOCKS" }),
    );
  });

  it("includes a target value in the create payload when set", () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1000" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. 100000"), { target: { value: "50000" } });
    fireEvent.click(screen.getByText("Add investment"));

    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "CDB", amount: 1000, targetValue: 50000 }),
    );
  });

  it("omits the target value from the create payload when left blank", () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1000" } });
    fireEvent.click(screen.getByText("Add investment"));

    const payload = (create.mutateAsync as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(payload.targetValue).toBeUndefined();
  });

  it("renders edit mode with a delete action", () => {
    editInvestment();
    renderWithProviders(<NewInvestmentScreen />);
    expect(screen.getByText("Edit investment")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();
    expect(screen.getByText("Delete investment")).toBeTruthy();
  });

  it("hides the advanced fields until the section is expanded", () => {
    renderWithProviders(<NewInvestmentScreen />);
    expect(screen.getByText("Advanced (optional)")).toBeTruthy();
    expect(screen.queryByText("Institution")).toBeNull();
    expect(screen.queryByText("Benchmark")).toBeNull();

    fireEvent.click(screen.getByText("Advanced (optional)"));

    expect(screen.getByText("Institution")).toBeTruthy();
    expect(screen.getByText("Liquidity")).toBeTruthy();
    expect(screen.getByText("Maturity date")).toBeTruthy();
    expect(screen.getByText("Quantity")).toBeTruthy();
    expect(screen.getByText("Unit price")).toBeTruthy();
    expect(screen.getByText("Benchmark")).toBeTruthy();
    expect(screen.getByText("Notes")).toBeTruthy();
  });

  it("includes the advanced metadata in the create payload when set", () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1000" } });

    fireEvent.click(screen.getByText("Advanced (optional)"));
    fireEvent.change(screen.getByPlaceholderText("e.g. Nubank"), {
      target: { value: "Nubank" },
    });
    fireEvent.change(screen.getByPlaceholderText("Anything worth remembering"), {
      target: { value: "Emergency stash" },
    });

    fireEvent.click(screen.getByText("Add investment"));

    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "CDB",
        amount: 1000,
        institution: "Nubank",
        notes: "Emergency stash",
      }),
    );
  });

  it("omits advanced metadata from the create payload when left blank", () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1000" } });
    fireEvent.click(screen.getByText("Add investment"));

    expect(create.mutateAsync).toHaveBeenCalledTimes(1);
    const payload = (create.mutateAsync as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(payload.institution).toBeUndefined();
    expect(payload.notes).toBeUndefined();
    expect(payload.benchmarkType).toBeUndefined();
  });

  it("includes liquidity, quantity, unit price and benchmark metadata when set", () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.click(screen.getByText("Advanced (optional)"));
    const amounts = screen.getAllByPlaceholderText("0.00");
    fireEvent.change(amounts[0]!, { target: { value: "1000" } }); // amount
    fireEvent.change(amounts[1]!, { target: { value: "9.5" } }); // unit price
    fireEvent.change(screen.getByPlaceholderText("0"), { target: { value: "10" } }); // quantity
    fireEvent.change(screen.getByPlaceholderText("e.g. 110 for 110% CDI"), {
      target: { value: "110" },
    });
    fireEvent.click(screen.getByText("Daily"));
    fireEvent.click(screen.getByText("CDI"));
    fireEvent.click(screen.getByText("Add investment"));
    expect(create.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        liquidity: "DAILY",
        quantity: 10,
        unitPrice: 9.5,
        benchmarkType: "CDI",
        benchmarkValue: 110,
      }),
    );
  });

  it("submits a planned investment", () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1000" } });
    fireEvent.click(screen.getByText("Planned"));
    fireEvent.click(screen.getByText("Add investment"));
    expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ isPlanned: true }));
  });

  it("shows an error message when creating fails", async () => {
    vi.mocked(useCreateInvestment).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("save boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1000" } });
    fireEvent.click(screen.getByText("Add investment"));
    await waitFor(() => expect(screen.getByText("save boom")).toBeTruthy());
  });

  it("saves changes through update in edit mode", async () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "i1" });
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateInvestment).mockReturnValue(update as never);
    vi.mocked(useInvestmentForEdit).mockReturnValue(
      useQueryStub(makeInvestment({ id: "i1", name: "Selic", amount: 1000 })) as never,
    );
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ id: "i1", input: expect.objectContaining({ name: "Selic" }) }),
      ),
    );
  });

  it("deletes an investment after confirmation", async () => {
    editInvestment();
    const remove = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useDeleteInvestment).mockReturnValue(remove as never);
    vi.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === "Delete")?.onPress?.();
    });
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.click(screen.getByText("Delete investment"));
    await waitFor(() => expect(remove.mutateAsync).toHaveBeenCalledWith("i1"));
  });

  it("shows a loading state, not a blank form, while the investment loads", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "i1" });
    vi.mocked(useInvestmentForEdit).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<NewInvestmentScreen />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    expect(screen.queryByPlaceholderText("e.g. Tesouro Selic 2029")).toBeNull();
    expect(useInvestmentForEdit).toHaveBeenCalledWith("i1");
  });

  it("fills the form once the investment arrives", async () => {
    const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };
    vi.mocked(useUpdateInvestment).mockReturnValue(update as never);
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "i1" });
    vi.mocked(useInvestmentForEdit).mockReturnValue(useQueryLoadingStub() as never);
    const { rerender } = renderWithProviders(<NewInvestmentScreen />);

    vi.mocked(useInvestmentForEdit).mockReturnValue(
      useQueryStub(makeInvestment({ id: "i1", name: "Selic", amount: 1000 })) as never,
    );
    rerender(<NewInvestmentScreen />);
    expect(screen.getByDisplayValue("Selic")).toBeTruthy();
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(update.mutateAsync).toHaveBeenCalledWith({
        id: "i1",
        input: expect.objectContaining({ name: "Selic", amount: 1000 }),
      }),
    );
  });

  it("offers a retry when the investment fails to load", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "i1" });
    const failed = useQueryErrorStub();
    vi.mocked(useInvestmentForEdit).mockReturnValue(failed as never);
    renderWithProviders(<NewInvestmentScreen />);
    expect(screen.getByText("Couldn't load this item.")).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
    fireEvent.click(screen.getByText("Retry"));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("says so when the investment no longer exists", () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ id: "i1" });
    vi.mocked(useInvestmentForEdit).mockReturnValue(useQueryStub(null) as never);
    renderWithProviders(<NewInvestmentScreen />);
    expect(screen.getByText(/couldn't be found/)).toBeTruthy();
    expect(screen.queryByText("Save changes")).toBeNull();
  });

  it("shows a translated error and does not save when the maturity date is not a real date", async () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1000" } });
    fireEvent.click(screen.getByText("Advanced (optional)"));
    fireEvent.change(screen.getByPlaceholderText("YYYY-MM-DD"), {
      target: { value: "2029-13-45" },
    });
    fireEvent.click(screen.getByText("Add investment"));
    await waitFor(() => expect(screen.getByText("Enter a valid date (YYYY-MM-DD).")).toBeTruthy());
    expect(screen.queryByText("Invalid time value")).toBeNull();
    expect(create.mutateAsync).not.toHaveBeenCalled();
  });

  it("saves a pt-BR amount with thousands dots", () => {
    renderWithProviders(<NewInvestmentScreen />);
    fireEvent.change(screen.getByPlaceholderText("e.g. Tesouro Selic 2029"), {
      target: { value: "CDB" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "1.234,56" } });
    fireEvent.click(screen.getByText("Add investment"));
    expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ amount: 1234.56 }));
  });
});
