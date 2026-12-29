import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { useLocale } from "next-intl";
import { useUiStore } from "@/lib/stores/ui-store";
import { ProjectionView } from "./projection-view";
import {
  makeWishlistItem,
  makeFund,
  useQueryStub,
  useQueryErrorStub,
  useQueryLoadingStub,
  renderWithUser,
} from "@/test-utils";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${Math.round(v)}`,
  getMonthlyRate: () => 0, // no yield in test → both curves equal
  CDI_ANNUAL_RATE: 0.1425,
}));

vi.mock("@/features/transactions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/transactions")>()),
  useTrendSummary: vi.fn(),
}));
vi.mock("@/features/purchase-wishlist", () => ({ usePurchaseWishlist: vi.fn() }));
// The projection measures each goal with the real getFundBalance.
vi.mock("@/features/funds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/funds")>()),
  useFunds: vi.fn(),
}));
vi.mock("./projection-chart", () => ({ ProjectionChart: () => <div data-testid="chart" /> }));

import { useTrendSummary } from "@/features/transactions";
import { usePurchaseWishlist } from "@/features/purchase-wishlist";
import { useFunds } from "@/features/funds";

const mockTrend = vi.mocked(useTrendSummary);
const mockWishlist = vi.mocked(usePurchaseWishlist);
const mockFunds = vi.mocked(useFunds);

function trendItem(month: string, income: number, expenses: number) {
  return {
    month,
    totalIncome: income,
    totalExpenses: expenses,
    totalInvestments: 0,
    plannedInvestments: 0,
    balance: income - expenses,
    plannedExpenses: 0,
    realizedExpenses: 0,
    plannedIncome: 0,
    realizedIncome: 0,
    movedToSavings: 0,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.mocked(useLocale).mockReturnValue("en");
  mockTrend.mockReturnValue(
    useQueryStub([trendItem("2026-08", 25400, 9300), trendItem("2026-09", 25400, 9300)]) as never,
  );
  mockWishlist.mockReturnValue(
    useQueryStub([
      makeWishlistItem({ price: 2800, plannedDate: "2026-08-10", purchased: false }),
    ]) as never,
  );
  mockFunds.mockReturnValue(
    useQueryStub([
      makeFund({ name: "Reserva", targetAmount: 60000, amount: 0, totalAmount: 0, parentId: null }),
      makeFund({ name: "Viagens", targetAmount: 30000, amount: 0, totalAmount: 0, parentId: null }),
    ]) as never,
  );
});

/** The hero card: the answer at the top of the page. */
const hero = () => screen.getByText(/^By September 2026 you will have$/).closest("div")!;

describe("ProjectionView", () => {
  // The field writes 0 back as soon as it is emptied, so typing after a clear would
  // append to that 0: select the whole value and paste over it, in one change.
  async function setMargin(user: UserEvent, value: string) {
    await user.tripleClick(screen.getByLabelText("Margin for unforeseen"));
    await user.paste(value);
  }

  // The margin control defaults to 4%; set it to 0 to assert the clean figures.
  async function setMarginZero(user: UserEvent) {
    await setMargin(user, "0");
  }

  it("answers first: the total at the end of the horizon, and the shortfall to the goals", async () => {
    const { user } = renderWithUser(<ProjectionView />);
    await setMarginZero(user);

    // (25400-9300-2800) + (25400-9300) = 13300 + 16100 = 29400
    expect(within(hero()).getByText("R$29400")).toBeInTheDocument();
    expect(screen.getByText(/Not enough to reach your goals' total/)).toBeInTheDocument();
    // goals 60000 + 30000; a shortfall is labelled as one, with a positive amount
    expect(screen.getByText("Left to save for your goals")).toBeInTheDocument();
    expect(screen.getByText("R$90000")).toBeInTheDocument();
    expect(screen.getByText("Short of your goals").nextElementSibling).toHaveTextContent("R$60600");
    expect(screen.queryByText("Above your goals")).not.toBeInTheDocument();
  });

  it("names the month the savings pass the goals when they do", async () => {
    mockFunds.mockReturnValue(
      useQueryStub([
        makeFund({
          name: "Reserva",
          targetAmount: 20000,
          amount: 0,
          totalAmount: 0,
          parentId: null,
        }),
      ]) as never,
    );
    const { user } = renderWithUser(<ProjectionView />);
    await setMarginZero(user);
    // 13300 after August, 29400 after September → passes 20000 in September.
    expect(screen.getByText("You pass your goals' total in September 2026.")).toBeInTheDocument();
    expect(screen.getByText("Above your goals").nextElementSibling).toHaveTextContent("R$9400");
  });

  it("merges the yield into one figure with the CDI estimate beside it", () => {
    render(<ProjectionView />);
    expect(screen.getByText("With CDI yield")).toBeInTheDocument();
    expect(screen.getByText("+R$0 at an estimated CDI of 14.25% a year")).toBeInTheDocument();
  });

  it("applies the default contingency margin (4% of income) to the projection", () => {
    render(<ProjectionView />);
    // 4% of 25400 = 1016 buffer each month → total 29400 − 2·1016 = 27368
    expect(within(hero()).getByText("R$27368")).toBeInTheDocument();
    // Buffer shown per month (2 months, same income), as a negative amount.
    expect(screen.getAllByText("R$-1016")).toHaveLength(2);
  });

  it("renders a month-by-month row per horizon month, named in words", () => {
    render(<ProjectionView />);
    expect(screen.getByText("Month by month")).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Aug 2026" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Sep 2026" })).toBeInTheDocument();
  });

  it("shows income in green with a plus sign", () => {
    render(<ProjectionView />);
    const income = screen.getAllByText("+R$25400");
    expect(income).toHaveLength(2);
    expect(income[0]).toHaveClass("text-series-income");
  });

  it("shows the net as a percentage of income per month", async () => {
    const { user } = renderWithUser(<ProjectionView />);
    await setMarginZero(user);
    // month 1 net 13300 / 25400 = 52%; month 2 net 16100 / 25400 = 63%
    expect(screen.getByText("52%")).toBeInTheDocument();
    expect(screen.getByText("63%")).toBeInTheDocument();
  });

  it("lists the individual goals under the chart", () => {
    render(<ProjectionView />);
    expect(screen.getByText("Reserva")).toBeInTheDocument();
    expect(screen.getByText("Viagens")).toBeInTheDocument();
  });

  it("shows an em dash for every % sub-line in a zero-income month", () => {
    mockTrend.mockReturnValue(useQueryStub([trendItem("2026-08", 0, 9300)]) as never);
    render(<ProjectionView />);
    // No income planned → a muted "Not planned", not a green zero; expenses %,
    // wishlist %, and net % all fall back to "—"; the buffer (4% of 0 = 0)
    // renders "—" as its value with no % sub-line.
    // expenses-pct + wishlist-pct + buffer-value + net-pct = 4 em dashes.
    expect(screen.getByText("Not planned")).toHaveClass("text-muted-foreground");
    expect(screen.getAllByText("—")).toHaveLength(4);
    expect(screen.queryByText("R$0")).not.toBeInTheDocument();
    expect(screen.getByText("R$-2800")).toBeInTheDocument(); // wishlist value still shown
  });

  it("clamps the margin input: >100 → 100, negative → 0, cleared → 0", async () => {
    const { user } = renderWithUser(<ProjectionView />);
    const input = screen.getByLabelText("Margin for unforeseen");

    await setMargin(user, "150");
    expect(input).toHaveValue(100);
    // buffer = 100% of 25400 per month
    expect(screen.getAllByText("R$-25400")).toHaveLength(2);

    await setMargin(user, "-5");
    expect(input).toHaveValue(0);
    expect(screen.queryByText("R$-25400")).not.toBeInTheDocument();

    await user.clear(input);
    expect(input).toHaveValue(0);
  });

  it("renders an em dash and no % sub-line for the buffer at margin 0", async () => {
    const { user } = renderWithUser(<ProjectionView />);
    await setMarginZero(user);
    // buffer "—" ×2 months + month-2 wishlist "—" (no wishlist item) = 3.
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(screen.queryByText("4%")).not.toBeInTheDocument();
  });

  it("shows the buffer % sub-line at the default 4% margin", () => {
    render(<ProjectionView />);
    // 1016 / 25400 = 4% in both months.
    expect(screen.getAllByText("4%")).toHaveLength(2);
  });

  it("shows expenses and wishlist % of income, hiding the wishlist % when zero", () => {
    render(<ProjectionView />);
    // expenses 9300 / 25400 = 37% (both months); wishlist 2800 / 25400 = 11% (month 1 only).
    expect(screen.getAllByText("37%")).toHaveLength(2);
    expect(screen.getAllByText("11%")).toHaveLength(1);
    // Month 2 has no wishlist → its cell is an em dash with no % sub-line.
    expect(screen.getAllByText("—")).toHaveLength(1);
  });

  it("keeps planned spending neutral: expenses are not painted red", () => {
    render(<ProjectionView />);
    const expensesCell = screen.getAllByText("R$-9300")[0]!.closest("td");
    expect(expensesCell).not.toHaveClass("text-negative");
  });

  it("recomputes the net % with the default 4% margin applied", () => {
    render(<ProjectionView />);
    // m1 net = 25400 − 9300 − 2800 − 1016 = 12284 → 48%; m2 net = 15084 → 59%
    expect(screen.getByText("48%")).toBeInTheDocument();
    expect(screen.getByText("59%")).toBeInTheDocument();
    expect(screen.queryByText("52%")).not.toBeInTheDocument();
  });

  it("updates the answer and table when the margin is raised", async () => {
    const { user } = renderWithUser(<ProjectionView />);
    await setMargin(user, "10");
    // buffer = 2540/month; total = (25400−9300−2800−2540) + (25400−9300−2540) = 24320
    expect(screen.getAllByText("R$-2540")).toHaveLength(2);
    expect(within(hero()).getByText("R$24320")).toBeInTheDocument();
  });

  it("remembers the margin for the next visit", async () => {
    const { user, unmount } = renderWithUser(<ProjectionView />);
    await setMargin(user, "10");
    unmount();
    expect(localStorage.getItem("arcula:projection:contingency")).toBe("10");
  });

  it("starts the starting amount empty and leaves the totals untouched", () => {
    render(<ProjectionView />);
    expect(screen.getByLabelText("Starting amount")).toHaveValue("");
    expect(within(hero()).getByText("R$27368")).toBeInTheDocument();
  });

  it("adds the starting amount to the accumulated totals", async () => {
    const { user } = renderWithUser(<ProjectionView />);
    await setMarginZero(user);
    await user.type(screen.getByLabelText("Starting amount"), "10,000");

    // 10000 + 13300 = 23300 in month 1, + 16100 = 39400 at the end.
    expect(within(hero()).getByText("R$39400")).toBeInTheDocument();
    expect(screen.getByText("R$23300")).toBeInTheDocument();
    // The shortfall to the 90000 goals total moves with it: 90000 − 39400.
    expect(screen.getByText("Short of your goals").nextElementSibling).toHaveTextContent("R$50600");
    // The month nets are unaffected — only the running total shifts.
    expect(screen.getByText("52%")).toBeInTheDocument();
  });

  it("reads a Brazilian '1.000' as one thousand, not one", async () => {
    vi.mocked(useLocale).mockReturnValue("pt-BR");
    const { user } = renderWithUser(<ProjectionView />);
    await setMarginZero(user);
    await user.type(screen.getByLabelText("Starting amount"), "1.000");
    // 1000 + 13300 in the first month.
    expect(screen.getByText("R$14300")).toBeInTheDocument();
  });

  it("ignores a negative starting amount", async () => {
    const { user } = renderWithUser(<ProjectionView />);
    await user.type(screen.getByLabelText("Starting amount"), "-500");
    expect(within(hero()).getByText("R$27368")).toBeInTheDocument();
  });

  it("asks the goals only for what they still need, not their full targets", async () => {
    mockFunds.mockReturnValue(
      useQueryStub([
        // Saved 45 000 of 60 000: needs 15 000. The 5 000 spent doesn't move it back.
        makeFund({
          name: "Reserva",
          targetAmount: 60000,
          amount: 45000,
          totalAmount: 45000,
          spent: 5000,
          parentId: null,
        }),
        makeFund({
          name: "Viagens",
          targetAmount: 30000,
          amount: 0,
          totalAmount: 0,
          parentId: null,
        }),
      ]) as never,
    );
    const { user } = renderWithUser(<ProjectionView />);
    await setMarginZero(user);
    // 15 000 + 30 000 still to save, against 29 400 saved by September.
    expect(screen.getByText("Left to save for your goals").nextElementSibling).toHaveTextContent(
      "R$45000",
    );
    expect(screen.getByText("Short of your goals").nextElementSibling).toHaveTextContent("R$15600");
    // Each goal shows what it still needs out of its target.
    expect(screen.getByText("of R$60000")).toBeInTheDocument();
    expect(screen.getByText("R$15000")).toBeInTheDocument();
  });

  it("offers no shortcut to start from what the goals hold: the goals' total already counts it", () => {
    render(<ProjectionView />);
    expect(screen.queryByRole("button", { name: /goals hold/i })).toBeNull();
  });

  it("paints a negative net and a negative running total red", async () => {
    const { user } = renderWithUser(<ProjectionView />);
    await setMargin(user, "100");
    // m1 net = 25400 − 9300 − 2800 − 25400 = −12100, also month 1's running total.
    const cells = screen.getAllByText("R$-12100").map((el) => el.closest("td"));
    expect(cells).toHaveLength(2);
    for (const td of cells) expect(td).toHaveClass("text-negative");
    expect(screen.getByText("-48%")).toHaveClass("text-negative");
  });

  it("marks months with no income as not planned and the answer as incomplete, not short", async () => {
    mockTrend.mockReturnValue(
      useQueryStub([trendItem("2026-08", 25400, 9300), trendItem("2026-09", 0, 9300)]) as never,
    );
    const { user } = renderWithUser(<ProjectionView />);

    expect(screen.getByText("Not planned")).toBeInTheDocument();
    expect(screen.getByText(/^Incomplete: some months have no income planned/)).toBeInTheDocument();
    expect(screen.queryByText(/Not enough to reach/)).not.toBeInTheDocument();
    expect(screen.queryByText("Short of your goals")).not.toBeInTheDocument();
    expect(screen.getByText("No income planned for Sep 2026.")).toBeInTheDocument();
    // A month without income is not painted as a loss.
    const september = screen.getByRole("row", { name: /^Sep 2026/ });
    for (const td of within(september).getAllByRole("cell")) {
      expect(td).not.toHaveClass("text-negative");
    }

    await user.click(screen.getByRole("button", { name: "Add recurring income" }));
    expect(useUiStore.getState().newTransaction).toMatchObject({
      open: true,
      prefill: { recurring: true, date: "2026-09-01" },
    });
  });

  it("shows the month's net as the dashboard balance and names what went into savings", () => {
    mockWishlist.mockReturnValue(useQueryStub([]) as never);
    mockTrend.mockReturnValue(
      useQueryStub([{ ...trendItem("2026-08", 10000, 5000), movedToSavings: 6000 }]) as never,
    );
    render(<ProjectionView />);

    const row = screen.getByRole("row", { name: /^Aug 2026/ });
    // Net: 10000 − 5000 − 400 buffer − 6000 = −1400; the total keeps the 6000.
    expect(within(row).getByText("R$-1400")).toBeInTheDocument();
    expect(within(row).getByText("R$6000 into investments and goals")).toBeInTheDocument();
    expect(within(row).getByText("R$4600")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "dashboard" })).toHaveAttribute("href", "/");
  });

  it("asks for data instead of drawing a plan of zeros", () => {
    mockTrend.mockReturnValue(
      useQueryStub([trendItem("2026-08", 0, 0), trendItem("2026-09", 0, 0)]) as never,
    );
    render(<ProjectionView />);
    expect(screen.getByText("Nothing to project yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add income" })).toHaveAttribute(
      "href",
      "/transactions?type=income",
    );
    expect(screen.queryByTestId("chart")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Margin for unforeseen")).not.toBeInTheDocument();
  });

  it("keeps the controls and offers a retry when the trend fails", async () => {
    const failed = useQueryErrorStub("boom");
    mockTrend.mockReturnValue(failed as never);
    const { user } = renderWithUser(<ProjectionView />);
    expect(screen.getByText("Couldn't load the projection.")).toBeInTheDocument();
    expect(screen.getByLabelText("Margin for unforeseen")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("shows a skeleton only before the first data, and dims the page while a new horizon loads", () => {
    mockTrend.mockReturnValue(useQueryLoadingStub() as never);
    const { unmount } = render(<ProjectionView />);
    expect(screen.queryByTestId("chart")).not.toBeInTheDocument();
    unmount();

    mockTrend.mockReturnValue({
      ...useQueryStub([trendItem("2026-08", 25400, 9300)]),
      isPlaceholderData: true,
    } as never);
    render(<ProjectionView />);
    expect(screen.getByTestId("chart")).toBeInTheDocument();
    // The dimmed, busy region is the one holding the chart.
    const busy = screen.getByTestId("chart").closest("[aria-busy]");
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(busy).toHaveClass("opacity-60");
  });
});
