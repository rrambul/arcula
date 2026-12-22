import { describe, it, expect, vi } from "vitest";
import { render, renderHook, screen } from "@testing-library/react";
import type { MonthlySummary } from "@arcula/shared-types";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import type { InvestmentSummary } from "@/features/investments/api/use-investments";
import { makeCategory, makeTransaction } from "@/test-utils";
import { DashboardMonthSection } from "./dashboard-month-section";
import { DashboardBreakdownSection } from "./dashboard-breakdown-section";
import { DashboardPlanSection } from "./dashboard-plan-section";
import { DashboardInvestmentsSection } from "./dashboard-investments-section";
import { useDashboardBreakdown } from "./use-dashboard-breakdown";

vi.mock("@/features/allowance", () => ({
  ALLOWANCE_BREAKDOWN_ID: "allowance-breakdown",
  useSafetyMargin: () => [10, vi.fn()],
  useAllowance: () => ({ data: { stillAvailable: -1170.77 } }),
  AllowanceCard: ({ plannedWishlist }: { plannedWishlist: number }) => (
    <div>allowance {plannedWishlist}</div>
  ),
}));
vi.mock("@/features/commitments", () => ({
  IncomeCommitmentCard: ({ from }: { from: string }) => <div>commitments {from}</div>,
}));
vi.mock("@/features/budget-groups", () => ({
  BudgetGroupDashboardCard: ({
    income,
    stillAvailable,
  }: {
    income: number;
    stillAvailable: number | null;
  }) => (
    <div>
      budgets {income} plan {stillAvailable}
    </div>
  ),
}));
vi.mock("@/components/charts/lazy-charts", () => ({
  TrendBarChart: ({ data }: { data: unknown[] }) => <div>trend {data.length}</div>,
}));
vi.mock("./plan-status-card", () => ({
  PlanStatusCard: ({ items }: { items: unknown[] }) => <div>plan status {items.length}</div>,
}));
vi.mock("./balance-card", () => ({
  BalanceCard: ({ balance, totalExpenses }: { balance: number; totalExpenses: number }) => (
    <div>
      balance {balance} / {totalExpenses}
    </div>
  ),
}));
vi.mock("./planned-vs-realized-card", () => ({
  PlannedVsRealizedCard: () => <div>planned vs realized</div>,
}));
vi.mock("./category-breakdown-list", () => ({
  CategoryBreakdownList: ({ rows, emptyKey }: { rows: unknown[]; emptyKey: string }) => (
    <div>
      {emptyKey} {rows.length}
    </div>
  ),
}));
vi.mock("./investment-rate-card", () => ({
  InvestmentRateCard: ({ rate }: { rate: number }) => <div>rate {rate}</div>,
}));
vi.mock("./investment-stat-tiles", () => ({
  InvestmentStatTiles: () => <div>stat tiles</div>,
}));

function summary(overrides: Partial<MonthlySummary> = {}): MonthlySummary {
  return {
    month: "2026-10",
    totalIncome: 5000,
    totalExpenses: 3000,
    totalInvestments: 0,
    balance: 2000,
    plannedVsRealized: {} as MonthlySummary["plannedVsRealized"],
    expensesByCategory: [{ categoryId: "c1", categoryName: "Food", color: null, total: 300 }],
    receivablesByCategory: [],
    budgetGroupSummary: [],
    ...overrides,
  };
}

describe("DashboardMonthSection", () => {
  it("shows the allowance, the plan status and the balance", () => {
    render(
      <DashboardMonthSection
        plannedWishlist={120}
        planStatus={[]}
        balance={2000}
        realizedBalance={500}
        prevSummary={undefined}
        totalIncome={5000}
        totalExpenses={3000}
      />,
    );
    expect(screen.getByText("This month")).toBeInTheDocument();
    expect(screen.getByText("allowance 120")).toBeInTheDocument();
    expect(screen.getByText("plan status 0")).toBeInTheDocument();
    expect(screen.getByText("balance 2000 / 3000")).toBeInTheDocument();
  });
});

describe("DashboardBreakdownSection", () => {
  it("shows both category lists and the trend", () => {
    render(
      <DashboardBreakdownSection
        expenseRows={[]}
        incomeRows={[]}
        totalIncome={5000}
        trend={undefined}
      />,
    );
    expect(screen.getByText("Breakdown")).toBeInTheDocument();
    expect(screen.getByText("Expenses by category")).toBeInTheDocument();
    expect(screen.getByText("Income by category")).toBeInTheDocument();
    expect(screen.getByText("noExpenseData 0")).toBeInTheDocument();
    expect(screen.getByText("noIncomeData 0")).toBeInTheDocument();
    expect(screen.getByText("trend 0")).toBeInTheDocument();
  });
});

describe("DashboardPlanSection", () => {
  it("shows planned vs realized, the commitments and the budgets when there is data", () => {
    render(
      <DashboardPlanSection
        month="2026-10"
        summary={summary()}
        budgetGroups={[]}
        hasAnyData
        hasBudgetGroups
      />,
    );
    expect(screen.getByText("Plan")).toBeInTheDocument();
    expect(screen.getByText("planned vs realized")).toBeInTheDocument();
    expect(screen.getByText("commitments 2026-10")).toBeInTheDocument();
    expect(screen.getByText("budgets 5000 plan -1170.77")).toBeInTheDocument();
  });

  it("shows only the heading without a summary or data", () => {
    render(
      <DashboardPlanSection
        month="2026-10"
        summary={undefined}
        budgetGroups={undefined}
        hasAnyData={false}
        hasBudgetGroups
      />,
    );
    expect(screen.getByText("Plan")).toBeInTheDocument();
    expect(screen.queryByText("planned vs realized")).not.toBeInTheDocument();
    expect(screen.queryByText(/commitments/)).not.toBeInTheDocument();
    expect(screen.queryByText(/budgets/)).not.toBeInTheDocument();
  });
});

describe("DashboardInvestmentsSection", () => {
  const investments = {} as InvestmentSummary;

  it("shows the rate card when the month has a rate", () => {
    render(
      <DashboardInvestmentsSection
        summary={investments}
        rate={0.2}
        invested={1000}
        income={5000}
      />,
    );
    expect(screen.getByText("Investments")).toBeInTheDocument();
    expect(screen.getByText("rate 0.2")).toBeInTheDocument();
    expect(screen.getByText("stat tiles")).toBeInTheDocument();
  });

  it("hides the rate card without a rate", () => {
    render(
      <DashboardInvestmentsSection summary={investments} rate={null} invested={0} income={5000} />,
    );
    expect(screen.queryByText(/^rate/)).not.toBeInTheDocument();
    expect(screen.getByText("stat tiles")).toBeInTheDocument();
  });
});

describe("useDashboardBreakdown", () => {
  it("uses the summary's totals, split unknown, until the transactions load", () => {
    const { result } = renderHook(() => useDashboardBreakdown(undefined, undefined, summary()));
    expect(result.current.expenseRows).toEqual([
      expect.objectContaining({ categoryId: "c1", name: "Food", total: 300, realized: null }),
    ]);
    expect(result.current.incomeRows).toEqual([]);
  });

  it("has no rows without a summary or transactions", () => {
    const { result } = renderHook(() => useDashboardBreakdown(undefined, undefined, undefined));
    expect(result.current).toEqual({ expenseRows: [], incomeRows: [] });
  });

  it("splits each category into realized and planned once the transactions load", () => {
    const categories = [makeCategory({ id: "c1", name: "Food", color: "#ff0000" })];
    const transactions = [
      makeTransaction({
        categoryId: "c1",
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PAID,
        amount: 100,
      }),
      makeTransaction({
        categoryId: "c1",
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PLANNED,
        amount: 50,
      }),
      makeTransaction({
        categoryId: "c2",
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.RECEIVED,
        amount: 900,
      }),
    ];
    const { result } = renderHook(() => useDashboardBreakdown(transactions, categories, summary()));
    expect(result.current.expenseRows).toEqual([
      expect.objectContaining({
        name: "Food",
        color: "#ff0000",
        realized: 100,
        planned: 50,
        total: 150,
      }),
    ]);
    expect(result.current.incomeRows).toEqual([
      expect.objectContaining({ categoryId: "c2", realized: 900, total: 900 }),
    ]);
  });
});
