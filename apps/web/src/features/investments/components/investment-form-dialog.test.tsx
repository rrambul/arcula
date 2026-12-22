import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { InvestmentFormDialog } from "./investment-form-dialog";
import { makeInvestment, renderWithUser } from "@/test-utils";

const { create, update } = vi.hoisted(() => ({
  create: { mutate: vi.fn(), isPending: false },
  update: { mutate: vi.fn(), isPending: false },
}));

vi.mock("../api/use-investments", () => ({
  useCreateInvestment: () => create,
  useUpdateInvestment: () => update,
}));

describe("InvestmentFormDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the create title with an empty form", () => {
    render(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("New investment")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });

  it("prefills when editing", () => {
    render(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ name: "Tesouro Selic" }) as never}
      />,
    );
    expect(screen.getByText("Edit investment")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Tesouro Selic");
  });

  it("blocks submit and flags the name when empty", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(create.mutate).not.toHaveBeenCalled();
  });

  it("closes via Cancel", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("renders the optional current value field", () => {
    render(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByLabelText("Current value (optional)")).toBeInTheDocument();
  });

  it("prefills current value when editing a marked investment", () => {
    render(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ currentValue: 11000 }) as never}
      />,
    );
    expect(screen.getByLabelText("Current value (optional)")).toHaveValue("11000.00");
  });

  it("offers the expanded Brazilian asset classes", () => {
    render(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("option", { name: "Crypto" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Real Estate Funds (FII)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Pension (Previdência)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "COE" })).toBeInTheDocument();
  });

  it("folds the position details behind More details on a new position", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: "More details (optional)" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Institution / Issuer (optional)")).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Institution / Issuer (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Liquidity (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Maturity (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Quantity (optional)")).toBeInTheDocument();
  });

  it("prefills institution and liquidity when editing", () => {
    render(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ institution: "NuInvest", liquidity: "AT_MATURITY" }) as never}
      />,
    );
    expect(screen.getByLabelText("Institution / Issuer (optional)")).toHaveValue("NuInvest");
    expect(screen.getByLabelText("Liquidity (optional)")).toHaveValue("AT_MATURITY");
  });

  it("lets you declare a benchmark contract", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "More details (optional)" }));
    expect(screen.getByLabelText("Benchmark (optional)")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "% of CDI" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "IPCA + spread" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Prefixed" })).toBeInTheDocument();
  });

  it("starts a new Tesouro Direto position at 100% of CDI, in plain view, and submits it", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Type"), "TREASURY");

    expect(screen.getByText(/^Tesouro Selic follows CDI/)).toBeInTheDocument();
    expect(screen.getByLabelText("Benchmark (optional)")).toHaveValue("CDI");
    expect(screen.getByLabelText("Rate / % (optional)")).toHaveValue(100);

    await user.type(screen.getByLabelText("Name"), "Tesouro Selic 2029");
    await user.type(screen.getByLabelText(/^Amount/), "5000");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({
      type: "TREASURY",
      benchmarkType: "CDI",
      benchmarkValue: 100,
    });
  });

  it("takes its own benchmark back when the type moves on, but keeps one the user picked", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    const type = screen.getByLabelText("Type");
    await user.selectOptions(type, "TREASURY");
    await user.selectOptions(type, "STOCKS");
    expect(screen.getByLabelText("Benchmark (optional)")).toHaveValue("");
    expect(screen.queryByText(/^Tesouro Selic follows CDI/)).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Benchmark (optional)"), "IPCA");
    await user.selectOptions(type, "TREASURY");
    expect(screen.getByLabelText("Benchmark (optional)")).toHaveValue("IPCA");
  });

  it("never changes the benchmark of a position being edited", async () => {
    const { user } = renderWithUser(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ type: "STOCKS", benchmarkType: null }) as never}
      />,
    );
    await user.selectOptions(screen.getByLabelText("Type"), "TREASURY");
    expect(screen.queryByLabelText("Benchmark (optional)")).not.toBeInTheDocument();
  });

  it("opens the details of an edited position that could project its yield but has no benchmark", () => {
    render(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ type: "TREASURY", benchmarkType: null }) as never}
      />,
    );
    expect(screen.getByLabelText("Benchmark (optional)")).toHaveValue("");
  });

  it("shows the date it will submit and starts the amount blank", () => {
    render(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    // A date input given a Date object renders empty; the form must show the day.
    expect(screen.getByLabelText<HTMLInputElement>("Date").value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(screen.getByLabelText("Amount")).toHaveValue("");
  });

  it("shows the maturity date of a position being edited", () => {
    render(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ maturityDate: "2029-03-01T00:00:00.000Z" }) as never}
      />,
    );
    expect(screen.getByLabelText("Maturity (optional)")).toHaveValue("2029-03-01");
  });

  it("says what is missing in the UI's language", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(screen.getByText("Enter an amount greater than zero")).toBeInTheDocument();
  });

  it("starts planned and dated as given when opened from the planned tab", () => {
    render(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        defaults={{ isPlanned: true, date: new Date("2027-02-01") }}
      />,
    );
    expect(screen.getByRole("checkbox", { name: "Not invested yet (planned)" })).toBeChecked();
    expect(screen.getByLabelText("Date")).toHaveValue("2027-02-01");
  });

  it("submits a new investment", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Name"), "Tesouro IPCA");
    await user.type(screen.getByLabelText(/Amount/), "5000");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    const [payload] = create.mutate.mock.calls[0]!;
    expect(payload).toMatchObject({ name: "Tesouro IPCA", amount: 5000, recordTransaction: true });
  });

  it("can leave the month's transactions out, for money that never left the account", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Name"), "Cashback");
    await user.type(screen.getByLabelText(/Amount/), "250");
    await user.click(screen.getByLabelText("Add to this month's transactions"));
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ recordTransaction: false });
  });

  it("offers the choice only for a new investment", () => {
    render(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ name: "Old" }) as never}
      />,
    );
    expect(screen.queryByLabelText("Add to this month's transactions")).not.toBeInTheDocument();
  });

  it("renders the optional target value field", () => {
    render(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByLabelText("Target value (optional)")).toBeInTheDocument();
  });

  it("prefills the target value when editing", () => {
    render(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ targetValue: 50000 }) as never}
      />,
    );
    expect(screen.getByLabelText("Target value (optional)")).toHaveValue("50000.00");
  });

  it("previews progress toward the target as it's typed", async () => {
    const { user } = renderWithUser(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ currentValue: 25000, totalAmount: 20000 }) as never}
      />,
    );
    await user.clear(screen.getByLabelText("Target value (optional)"));
    await user.type(screen.getByLabelText("Target value (optional)"), "50000");
    await waitFor(() => expect(screen.getByText("Target progress")).toBeInTheDocument());
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  });

  it("submits the target value with the investment", async () => {
    const { user } = renderWithUser(<InvestmentFormDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText("Name"), "Tesouro IPCA");
    await user.type(screen.getByLabelText(/Amount/), "5000");
    await user.type(screen.getByLabelText("Target value (optional)"), "20000");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(create.mutate).toHaveBeenCalled());
    expect(create.mutate.mock.calls[0]![0]).toMatchObject({ targetValue: 20000 });
  });

  it("submits an edit to an existing investment", async () => {
    const { user } = renderWithUser(
      <InvestmentFormDialog
        open
        onOpenChange={vi.fn()}
        investment={makeInvestment({ name: "Old" }) as never}
      />,
    );
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "New Name");
    await user.click(screen.getByRole("button", { name: "Update" }));
    await waitFor(() => expect(update.mutate).toHaveBeenCalled());
  });
});
