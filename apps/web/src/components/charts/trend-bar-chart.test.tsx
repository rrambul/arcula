import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { TrendBarChart } from "./trend-bar-chart";
import { makeMonthTrendItem } from "@/test-utils";

vi.mock("./chart-utils", () => ({
  useIsMobile: vi.fn(() => false),
  useChartTheme: () => ({
    textColor: "#737373",
    gridColor: "#e5e5e5",
    tooltipBg: "#ffffff",
    tooltipBorder: "#e5e5e5",
    cursorFill: "rgba(0,0,0,0.1)",
    inkSeries: "#7b8a83",
  }),
}));

import { useIsMobile } from "./chart-utils";
const mockUseIsMobile = vi.mocked(useIsMobile);

vi.mock("recharts", () => {
  const MockResponsiveContainer = ({ children }: any) => (
    <div data-testid="responsive-container">{children}</div>
  );
  const MockBarChart = ({ margin, children }: any) => (
    <div data-testid="bar-chart" data-margin={JSON.stringify(margin)}>
      {children}
    </div>
  );
  const MockBar = ({ dataKey, name, fill, fillOpacity }: any) => (
    <div
      data-testid={`bar-${dataKey}`}
      data-name={name}
      data-fill={fill}
      data-opacity={fillOpacity}
    />
  );
  const MockXAxis = ({ tick }: any) => <div data-testid="x-axis" data-fontsize={tick?.fontSize} />;
  const MockYAxis = ({ hide, tickCount, tickFormatter }: any) => (
    <div
      data-testid="y-axis"
      data-hide={String(!!hide)}
      data-tickcount={tickCount}
      data-sample={tickFormatter?.(16000)}
    />
  );
  const MockCartesianGrid = () => <div data-testid="grid" />;
  const MockTooltip = () => <div data-testid="tooltip" />;
  const MockLegend = () => <div data-testid="legend" />;

  return {
    ResponsiveContainer: MockResponsiveContainer,
    BarChart: MockBarChart,
    Bar: MockBar,
    XAxis: MockXAxis,
    YAxis: MockYAxis,
    CartesianGrid: MockCartesianGrid,
    Tooltip: MockTooltip,
    Legend: MockLegend,
  };
});

const sampleData = [
  makeMonthTrendItem({ month: "2026-01" }),
  makeMonthTrendItem({
    month: "2026-02",
    totalIncome: 5500,
    totalExpenses: 3200,
    totalInvestments: 1200,
    balance: 1100,
    plannedExpenses: 2200,
    plannedIncome: 3500,
  }),
  makeMonthTrendItem({
    month: "2026-03",
    totalIncome: 6000,
    totalExpenses: 4000,
    totalInvestments: 800,
    balance: 1200,
    plannedExpenses: 2500,
    realizedExpenses: 1500,
    plannedIncome: 4000,
  }),
];

afterEach(() => {
  vi.clearAllMocks();
});

describe("TrendBarChart", () => {
  it("renders empty state when no data", () => {
    render(<TrendBarChart data={[]} />);
    expect(screen.getByText("No trend data available.")).toBeInTheDocument();
  });

  it("renders chart with bars on desktop", () => {
    mockUseIsMobile.mockReturnValue(false);
    render(<TrendBarChart data={sampleData} />);

    expect(screen.getByTestId("bar-chart")).toBeInTheDocument();
    expect(screen.getByTestId("bar-totalIncome")).toBeInTheDocument();
    expect(screen.getByTestId("bar-totalExpenses")).toBeInTheDocument();
    expect(screen.getByTestId("bar-totalInvestments")).toBeInTheDocument();
    // active investments solid, planned investments lighter
    expect(screen.getByTestId("bar-totalInvestments").dataset.opacity).toBeUndefined();
    expect(screen.getByTestId("bar-plannedInvestments")).toBeInTheDocument();
    expect(screen.getByTestId("bar-plannedInvestments").dataset.opacity).toBe("0.45");
  });

  it("draws expenses in the neutral ink series, not in red", () => {
    mockUseIsMobile.mockReturnValue(false);
    render(<TrendBarChart data={sampleData} />);

    expect(screen.getByTestId("bar-totalExpenses").dataset.fill).toBe("#7b8a83");
  });

  it("shows YAxis on desktop", () => {
    mockUseIsMobile.mockReturnValue(false);
    render(<TrendBarChart data={sampleData} />);

    const yAxis = screen.getByTestId("y-axis");
    expect(yAxis.dataset.hide).toBe("false");
  });

  it("keeps a three-tick YAxis on mobile, so the bars still have a scale", () => {
    mockUseIsMobile.mockReturnValue(true);
    render(<TrendBarChart data={sampleData} />);

    const yAxis = screen.getByTestId("y-axis");
    expect(yAxis.dataset.hide).toBe("false");
    expect(yAxis.dataset.tickcount).toBe("3");
  });

  it("labels the YAxis in compact BRL", () => {
    mockUseIsMobile.mockReturnValue(false);
    render(<TrendBarChart data={sampleData} />);

    expect(screen.getByTestId("y-axis").dataset.sample).toBe("R$\u00a016\u00a0mil");
  });

  it("names the months in the table in full", () => {
    mockUseIsMobile.mockReturnValue(false);
    render(<TrendBarChart data={sampleData} />);

    expect(screen.getByText("March 2026")).toBeInTheDocument();
  });

  it("uses a 12px font for XAxis on mobile", () => {
    mockUseIsMobile.mockReturnValue(true);
    render(<TrendBarChart data={sampleData} />);

    const xAxis = screen.getByTestId("x-axis");
    expect(xAxis.dataset.fontsize).toBe("12");
  });

  it("uses default font for XAxis on desktop", () => {
    mockUseIsMobile.mockReturnValue(false);
    render(<TrendBarChart data={sampleData} />);

    const xAxis = screen.getByTestId("x-axis");
    expect(xAxis.dataset.fontsize).toBe("14");
  });

  it("pulls the chart left a little on mobile", () => {
    mockUseIsMobile.mockReturnValue(true);
    render(<TrendBarChart data={sampleData} />);

    const chart = screen.getByTestId("bar-chart");
    const margin = JSON.parse(chart.dataset.margin!);
    expect(margin.left).toBe(-8);
  });

  it("applies no custom margin on desktop", () => {
    mockUseIsMobile.mockReturnValue(false);
    render(<TrendBarChart data={sampleData} />);

    const chart = screen.getByTestId("bar-chart");
    expect(chart.dataset.margin).toBeUndefined();
  });
});
