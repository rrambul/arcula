import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMonthStore } from "@/lib/stores/month-store";
import { render, screen } from "@testing-library/react";
import { AllowanceCard } from "./allowance-card";
import { makeAllowance, renderWithUser } from "@/test-utils";
import type { MonthlyAllowance } from "@arcula/shared-types";

const query = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isLoading: false,
  isError: false,
  ...over,
});

vi.mock("../api/use-allowance", () => ({
  useAllowance: vi.fn(() => query()),
}));

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (n: number) => `R$${n}`,
}));

import { useAllowance } from "../api/use-allowance";
const mockUse = vi.mocked(useAllowance);

const data = (over: Partial<MonthlyAllowance> = {}) => makeAllowance(over);

beforeEach(() => {
  useMonthStore.setState({ picked: "2026-09" });
  vi.clearAllMocks();
  window.localStorage.clear();
  mockUse.mockReturnValue(query() as any);
});

describe("AllowanceCard", () => {
  it("leads with what is still available and the daily pace", () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    render(<AllowanceCard />);

    // The headline alone — the breakdown that repeats it starts collapsed.
    expect(screen.getByText("R$6990")).toBeInTheDocument();
    expect(screen.getByText("R$582.5 a day for the 12 days left")).toBeInTheDocument();
    expect(screen.getByText("R$4310 of R$11300")).toBeInTheDocument();
  });

  it("keeps the arithmetic out of the way until asked for", () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    render(<AllowanceCard />);

    expect(screen.queryByText("Expected income")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show the breakdown" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("remembers that the breakdown was opened", async () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    const { user, unmount } = renderWithUser(<AllowanceCard />);

    await user.click(screen.getByRole("button", { name: "Show the breakdown" }));
    expect(window.localStorage.getItem("arcula:allowance:breakdown")).toBe("1");
    unmount();

    render(<AllowanceCard />);
    expect(screen.getByText("Expected income")).toBeInTheDocument();
  });

  it("shows the full pay-yourself-first breakdown", async () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    const { user } = renderWithUser(<AllowanceCard />);
    await user.click(screen.getByRole("button", { name: "Show the breakdown" }));

    expect(screen.getByText("Expected income")).toBeInTheDocument();
    expect(screen.getByText("Fixed costs and installments")).toBeInTheDocument();
    // One name for the aporte: the breakdown row and the tile above it agree.
    expect(screen.getAllByText("Monthly investment")).toHaveLength(2);
    expect(screen.getByText("Variable budget")).toBeInTheDocument();
    expect(screen.getByText("−R$8000")).toBeInTheDocument();
  });

  it("sets the results apart and writes a negative result as a shortfall, not a minus", async () => {
    mockUse.mockReturnValue(
      query({
        data: data({ allowance: -400, variableSpent: 770.77, stillAvailable: -1170.77 }),
      }) as any,
    );
    const { user } = renderWithUser(<AllowanceCard />);
    await user.click(screen.getByRole("button", { name: "Show the breakdown" }));

    const budget = screen.getByText("Variable budget").closest("div")!;
    expect(budget).toHaveClass("border-t");
    expect(budget).toHaveTextContent(/^=/);
    expect(screen.getByText("R$400 short")).toHaveClass("text-negative");
    expect(screen.getByText("R$1170.77 short")).toHaveClass("text-negative");
    // The line taken off keeps its minus sign.
    expect(screen.getByText("−R$770.77")).toBeInTheDocument();
  });

  it("writes a positive result plainly", async () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    const { user } = renderWithUser(<AllowanceCard />);
    await user.click(screen.getByRole("button", { name: "Show the breakdown" }));

    const still = screen.getByText("Still available").closest("div")!;
    expect(still).toHaveClass("border-t");
    expect(still).not.toHaveTextContent("short");
  });

  it("opens the breakdown when the dashboard is reached through its anchor", () => {
    window.history.replaceState(null, "", "/#allowance-breakdown");
    try {
      mockUse.mockReturnValue(query({ data: data() }) as any);
      render(<AllowanceCard />);
      expect(screen.getByText("Expected income")).toBeInTheDocument();
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("is headed by its title, so heading navigation reaches the page's main figure", () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    render(<AllowanceCard />);
    expect(screen.getByRole("heading", { name: "Still available to spend" })).toBeInTheDocument();
  });

  it("says what is left after the month's wishlist, and when it does not fit", () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    const available = data().stillAvailable;
    const view = render(<AllowanceCard plannedWishlist={100} />);
    expect(
      screen.getByText(`After this month's wishlist (R$100), R$${available - 100} is left.`),
    ).toBeInTheDocument();

    view.rerender(<AllowanceCard plannedWishlist={available + 250} />);
    expect(
      screen.getByText(
        `This month's wishlist (R$${available + 250}) is R$250 more than you can still spend.`,
      ),
    ).toBeInTheDocument();
  });

  it("keeps its title and offers a retry when the allowance fails to load", async () => {
    const refetch = vi.fn();
    mockUse.mockReturnValue(query({ isError: true, refetch }) as any);
    const { user } = renderWithUser(<AllowanceCard />);
    expect(screen.getByRole("heading", { name: "Still available to spend" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("calls out card spend that has not left the account", () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    render(<AllowanceCard />);
    expect(
      screen.getByText("R$2900 of that is on a card and hasn't left your account yet."),
    ).toBeInTheDocument();
  });

  it("hides the card warning when nothing is outstanding", () => {
    mockUse.mockReturnValue(query({ data: data({ variableOnCardUnpaid: 0 }) }) as any);
    render(<AllowanceCard />);
    expect(screen.queryByText(/hasn't left your account/)).not.toBeInTheDocument();
  });

  it("reports how far over budget the month went", () => {
    mockUse.mockReturnValue(
      query({ data: data({ variableSpent: 13000, stillAvailable: -1700, spentPct: 115 }) }) as any,
    );
    render(<AllowanceCard />);
    expect(screen.getByText("You're R$1700 over the month's variable budget.")).toBeInTheDocument();
  });

  it("says the month is closed when no days remain", () => {
    mockUse.mockReturnValue(query({ data: data({ daysRemaining: 0, dailyPace: null }) }) as any);
    useMonthStore.setState({ picked: "2026-08" });
    render(<AllowanceCard />);
    expect(screen.getByText("This month is closed.")).toBeInTheDocument();
  });

  it("nudges toward an investment target when nothing is reserved", () => {
    mockUse.mockReturnValue(
      query({
        data: data({ investmentFloor: 0, investmentReserved: 0, reservedForFuture: 0 }),
      }) as any,
    );
    render(<AllowanceCard />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/budget-groups");
    expect(link).toHaveTextContent("Set a monthly investment target");
  });

  it("hides the nudge once an aporte is set", () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    render(<AllowanceCard />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("warns when the reserve falls short of what the goals need", () => {
    mockUse.mockReturnValue(
      query({
        data: data({ goalsRequiredMonthly: 2833.33, goalsCoverage: -1033.33 }),
      }) as any,
    );
    render(<AllowanceCard />);
    expect(
      screen.getByText("R$1033.33 a month short of the R$2833.33 your goals need to land on time."),
    ).toBeInTheDocument();
  });

  it("confirms when the reserve covers the goals", () => {
    mockUse.mockReturnValue(
      query({
        data: data({ goalsRequiredMonthly: 6240, goalsCoverage: 1760 }),
      }) as any,
    );
    render(<AllowanceCard />);
    expect(
      screen.getByText("Your R$8000 reserved covers the R$6240 a month your goals need."),
    ).toBeInTheDocument();
  });

  it("refetches with the buffer the user picks and remembers it", async () => {
    mockUse.mockReturnValue(query({ data: data() }) as any);
    const { user } = renderWithUser(<AllowanceCard />);

    await user.selectOptions(screen.getByLabelText("Keep a buffer of"), "10");

    expect(mockUse).toHaveBeenLastCalledWith("2026-09", 10);
    expect(window.localStorage.getItem("arcula:allowance:margin")).toBe("10");
  });

  it("spreads what is left only up to the day the user picks, and remembers it", async () => {
    // September has 30 days; 12 remaining means today is the 19th.
    mockUse.mockReturnValue(
      query({ data: data({ stillAvailable: 940, daysRemaining: 12 }) }) as any,
    );
    const { user } = renderWithUser(<AllowanceCard />);

    await user.selectOptions(screen.getByLabelText("Pace until"), "23");

    expect(screen.getByText("R$188 a day for the 5 days until day 23")).toBeInTheDocument();
    expect(window.localStorage.getItem("arcula:allowance:end-day")).toBe("23");
  });

  it("only offers days from today on", () => {
    mockUse.mockReturnValue(query({ data: data({ daysRemaining: 12 }) }) as any);
    render(<AllowanceCard />);

    const options = Array.from(
      screen.getByLabelText<HTMLSelectElement>("Pace until").options,
      (o) => o.textContent,
    );
    expect(options[0]).toBe("Day 19");
    expect(options.at(-1)).toBe("Month end");
    expect(options).not.toContain("Day 18");
    expect(options).not.toContain("Day 30");
  });

  it("goes back to the month end when the stored day has passed", () => {
    window.localStorage.setItem("arcula:allowance:end-day", "10");
    mockUse.mockReturnValue(query({ data: data() }) as any);
    render(<AllowanceCard />);

    expect(screen.getByText("R$582.5 a day for the 12 days left")).toBeInTheDocument();
    expect(screen.getByLabelText("Pace until")).toHaveValue("0");
  });

  it("hides the end-day picker once the month is closed", () => {
    mockUse.mockReturnValue(query({ data: data({ daysRemaining: 0, dailyPace: null }) }) as any);
    useMonthStore.setState({ picked: "2026-08" });
    render(<AllowanceCard />);
    expect(screen.queryByLabelText("Pace until")).not.toBeInTheDocument();
  });

  it("renders a skeleton while loading", () => {
    mockUse.mockReturnValue(query({ isLoading: true }) as any);
    const { container } = render(<AllowanceCard />);
    // No accessible handle: the skeleton is grey bars in a region with aria-busy, no role or text.
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });

  it("renders an error message", () => {
    mockUse.mockReturnValue(query({ isError: true }) as any);
    render(<AllowanceCard />);
    expect(screen.getByText("Couldn't work out your allowance right now.")).toBeInTheDocument();
  });

  describe("monthly commitment and stretch goal", () => {
    it("shows the commitment with its progress and the share of income it came from", () => {
      mockUse.mockReturnValue(
        query({
          data: data({ investmentFloor: 5000, invested: 2500, investmentIncomePct: 20 }),
        }) as any,
      );
      render(<AllowanceCard />);

      expect(screen.getByText("Monthly investment")).toBeInTheDocument();
      expect(screen.getByText("R$5000")).toBeInTheDocument();
      expect(
        screen.getByText("The investment you committed to make: 20% of income."),
      ).toBeInTheDocument();
      expect(screen.getByRole("progressbar", { name: "Monthly investment" })).toHaveAttribute(
        "aria-valuenow",
        "50",
      );
      expect(screen.getByText("R$2500 so far")).toBeInTheDocument();
    });

    it("drops the share from the caption when the commitment is a fixed amount", () => {
      mockUse.mockReturnValue(query({ data: data({ investmentIncomePct: null }) }) as any);
      render(<AllowanceCard />);
      expect(screen.getByText("The investment you committed to make.")).toBeInTheDocument();
      expect(screen.queryByText(/% of income/)).not.toBeInTheDocument();
    });

    it("hides both tiles when nothing is committed", () => {
      mockUse.mockReturnValue(
        query({
          data: data({ investmentFloor: 0, investmentReserved: 0, reservedForFuture: 0 }),
        }) as any,
      );
      render(<AllowanceCard />);
      expect(screen.queryByText("Monthly investment")).not.toBeInTheDocument();
      expect(screen.queryByText("Stretch goal")).not.toBeInTheDocument();
    });

    it("leaves the stretch tile out when no stretch goal is set", () => {
      mockUse.mockReturnValue(query({ data: data({ stretchTarget: 0 }) }) as any);
      render(<AllowanceCard />);
      expect(screen.getByText("Monthly investment")).toBeInTheDocument();
      expect(screen.queryByText("Stretch goal")).not.toBeInTheDocument();
    });

    it("says how much of the stretch fits in today's slack", () => {
      mockUse.mockReturnValue(
        query({
          data: data({ stretchTarget: 2000, stretchInvested: 0, stretchAffordable: 1500 }),
        }) as any,
      );
      render(<AllowanceCard />);

      expect(screen.getByText("Stretch goal")).toBeInTheDocument();
      expect(screen.getByText("+ R$2000")).toBeInTheDocument();
      expect(screen.getByText("Extra investment when there is slack.")).toBeInTheDocument();
      expect(screen.getByText("R$1500 fits in today's slack")).toBeInTheDocument();
      // Nothing toward it yet: no progress to draw.
      expect(screen.queryByRole("progressbar", { name: "Stretch goal" })).not.toBeInTheDocument();
    });

    it("says there is no slack when nothing of the stretch fits", () => {
      mockUse.mockReturnValue(
        query({
          data: data({ stretchTarget: 2000, stretchInvested: 0, stretchAffordable: 0 }),
        }) as any,
      );
      render(<AllowanceCard />);
      expect(screen.getByText("No slack this month")).toBeInTheDocument();
    });

    it("marks the stretch done once the extra has been invested, with its progress", () => {
      mockUse.mockReturnValue(
        query({
          data: data({
            investmentFloor: 5000,
            invested: 7000,
            stretchTarget: 2000,
            stretchInvested: 2000,
            stretchAffordable: 0,
          }),
        }) as any,
      );
      render(<AllowanceCard />);

      expect(screen.getByText("Done")).toBeInTheDocument();
      expect(screen.getByRole("progressbar", { name: "Stretch goal" })).toHaveAttribute(
        "aria-valuenow",
        "100",
      );
      expect(screen.getByRole("progressbar", { name: "Monthly investment" })).toHaveAttribute(
        "aria-valuenow",
        "100",
      );
      expect(screen.getByText("R$2000 so far")).toBeInTheDocument();
    });

    it("shows partial stretch progress while it still fits", () => {
      mockUse.mockReturnValue(
        query({
          data: data({ stretchTarget: 2000, stretchInvested: 500, stretchAffordable: 1500 }),
        }) as any,
      );
      render(<AllowanceCard />);
      expect(screen.getByRole("progressbar", { name: "Stretch goal" })).toHaveAttribute(
        "aria-valuenow",
        "25",
      );
      expect(screen.getByText("R$500 so far")).toBeInTheDocument();
    });
  });
});
