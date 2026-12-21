import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { ContributionFormDialog } from "./contribution-form-dialog";
import { makeFund, renderWithUser } from "@/test-utils";

const mockAdd = vi.fn((_vars, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.());
const mockUpdate = vi.fn((_vars, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.());

vi.mock("../api/use-funds", () => ({
  useAddContribution: vi.fn(() => ({ mutate: mockAdd, isPending: false })),
  useUpdateFund: vi.fn(() => ({ mutate: mockUpdate, isPending: false })),
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (n: number) => `R$${n}`,
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  fundId: "fund-1",
  fundName: "Emergency",
  currentAvailable: 1000,
};

beforeEach(() => vi.clearAllMocks());

describe("ContributionFormDialog", () => {
  it("renders add mode with the current available amount", () => {
    render(<ContributionFormDialog {...baseProps} />);
    expect(screen.getByText("R$1000")).toBeInTheDocument();
    expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
  });

  it("projects the new available balance as an amount is entered", async () => {
    const { user } = renderWithUser(<ContributionFormDialog {...baseProps} />);
    await user.type(screen.getByLabelText(/amount/i), "250");
    expect(screen.getByText("R$1250")).toBeInTheDocument();
  });

  it("adds a contribution scoped to the fund and closes on success", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWithUser(
      <ContributionFormDialog {...baseProps} onOpenChange={onOpenChange} />,
    );
    await user.type(screen.getByLabelText(/amount/i), "300");
    await user.clear(screen.getByLabelText(/date/i));
    await user.type(screen.getByLabelText(/date/i), "2026-07-01");
    await user.click(screen.getByRole("button", { name: "Add contribution" }));
    await waitFor(() => expect(mockAdd).toHaveBeenCalled());
    expect(mockAdd.mock.calls[0]![0]).toMatchObject({ fundId: "fund-1" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("updates an existing contribution in edit mode", async () => {
    const contribution = makeFund({ id: "contrib-9", amount: 100, isPlanned: false }) as any;
    const { user } = renderWithUser(
      <ContributionFormDialog {...baseProps} contribution={contribution} />,
    );
    expect(screen.getAllByText(/edit contribution/i).length).toBeGreaterThan(0);
    await user.clear(screen.getByLabelText(/amount/i));
    await user.type(screen.getByLabelText(/amount/i), "150");
    await user.clear(screen.getByLabelText(/date/i));
    await user.type(screen.getByLabelText(/date/i), "2026-07-01");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalled());
    expect(mockUpdate.mock.calls[0]![0]).toMatchObject({ id: "contrib-9" });
  });

  it("names the goal in the description instead of repeating the title", () => {
    render(<ContributionFormDialog {...baseProps} />);
    expect(screen.getByText("To the goal Emergency")).toBeInTheDocument();
  });

  it("starts blank and dated today, and shows the date it will submit", () => {
    render(<ContributionFormDialog {...baseProps} />);
    expect(screen.getByLabelText<HTMLInputElement>(/amount/i).value).toBe("");
    expect(screen.getByLabelText<HTMLInputElement>(/date/i).value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("shows the stored date and amount when editing", () => {
    const contribution = makeFund({
      id: "contrib-9",
      amount: 800,
      date: "2026-09-05T00:00:00.000Z",
      isPlanned: false,
    }) as any;
    render(<ContributionFormDialog {...baseProps} contribution={contribution} />);
    expect(screen.getByLabelText<HTMLInputElement>(/date/i).value).toBe("2026-09-05");
    expect(screen.getByLabelText<HTMLInputElement>(/amount/i).value).toBe("800.00");
  });

  it("says a planned contribution does not change what's available", async () => {
    const { user } = renderWithUser(<ContributionFormDialog {...baseProps} />);
    await user.type(screen.getByLabelText(/amount/i), "500");
    await user.click(screen.getByRole("checkbox", { name: /not done yet/i }));
    expect(screen.queryByText("New available")).not.toBeInTheDocument();
    expect(
      screen.getByText("Doesn't change what's available until you confirm it."),
    ).toBeInTheDocument();
  });

  it("answers a blank amount with a translated message", async () => {
    const { user } = renderWithUser(<ContributionFormDialog {...baseProps} />);
    await user.click(screen.getByRole("button", { name: "Add contribution" }));
    expect(await screen.findByText("Enter an amount greater than zero")).toBeInTheDocument();
    expect(mockAdd).not.toHaveBeenCalled();
  });
});
