import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ProjectionChart } from "./projection-chart";
import type { ProjectionMonth } from "../lib/projection";

// Identity-ish currency so a cell's text is the number that was put in it —
// the point of these tests is which figure lands in which column.
vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v}`,
}));

vi.mock("@/components/charts/chart-utils", () => ({
  useIsMobile: vi.fn(() => false),
  useChartTheme: () => ({
    textColor: "#54635c",
    gridColor: "#e7eae3",
    tooltipBg: "#ffffff",
    tooltipBorder: "#e4e7e0",
    cursorFill: "rgba(4,120,87,0.06)",
    series: { income: "#117a46", expense: "#4a4e58", investment: "#7486a8", line: "#15171c" },
  }),
}));

import { useIsMobile } from "@/components/charts/chart-utils";
const mockUseIsMobile = vi.mocked(useIsMobile);

vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children, height, ...rest }: any) => (
    <div data-testid="responsive-container" data-height={height} aria-hidden={rest["aria-hidden"]}>
      {children}
    </div>
  ),
  ComposedChart: ({ data, children }: any) => (
    <div data-testid="line-chart" data-labels={JSON.stringify(data.map((d: any) => d.label))}>
      {children}
    </div>
  ),
  Line: ({ dataKey, name, stroke }: any) => (
    <div data-testid={`line-${dataKey}`} data-name={name} data-stroke={stroke} />
  ),
  Area: ({ dataKey, name, stroke, strokeOpacity }: any) => (
    <div
      data-testid={`area-${dataKey}`}
      data-name={name}
      data-stroke={stroke}
      data-stroke-opacity={strokeOpacity}
    />
  ),
  XAxis: () => <div data-testid="x-axis" />,
  // Run the formatters the component hands recharts, so the axis/tooltip text
  // the user actually reads is assertable.
  YAxis: ({ tickFormatter, hide, domain }: any) => (
    <div data-testid="y-axis" data-hide={String(!!hide)} data-domain={JSON.stringify(domain)}>
      {[0, 12500, -5000, 90000].map((v) => tickFormatter(v)).join("|")}
    </div>
  ),
  CartesianGrid: () => <div data-testid="grid" />,
  Tooltip: ({ formatter, labelFormatter }: any) => (
    <div data-testid="tooltip">
      {formatter(12650)}|{labelFormatter("Mar 26")}
    </div>
  ),
  Legend: () => <div data-testid="legend" />,
  ReferenceLine: ({ y, label, ifOverflow }: any) => (
    <div
      data-testid="reference-line"
      data-y={y}
      data-label={label?.value}
      data-overflow={ifOverflow}
      data-font={label?.fontSize}
    />
  ),
}));

const march: ProjectionMonth = {
  month: "2026-03",
  income: 9000,
  expenses: 5000,
  wishlist: 500,
  contingency: 900,
  movedToSavings: 0,
  net: 2600,
  incomeMissing: false,
  cumulative: 12600,
  cumulativeWithYield: 12650,
};

const april: ProjectionMonth = {
  month: "2026-04",
  income: 9100,
  expenses: 5100,
  wishlist: 0,
  contingency: 910,
  movedToSavings: 0,
  incomeMissing: false,
  net: 3090,
  cumulative: 15690,
  cumulativeWithYield: 15788,
};

/** The sr-only caption table, read as a header -> cell map per row. */
function readCaptionTable() {
  const table = screen.getByRole("table");
  const headers = within(table)
    .getAllByRole("columnheader")
    .map((th) => th.textContent);
  return within(table)
    .getAllByRole("row")
    .slice(1) // drop the header row
    .map((row) => {
      const cells = within(row)
        .getAllByRole("cell")
        .map((td) => td.textContent);
      return Object.fromEntries(headers.map((h, i) => [h, cells[i]])) as Record<string, string>;
    });
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("ProjectionChart", () => {
  it("files each month's net, accumulated and with-yield figures under its own column header", () => {
    render(<ProjectionChart data={[march, april]} goalTotal={0} />);

    const rows = readCaptionTable();
    expect(rows).toEqual([
      {
        Month: "March 2026",
        Net: "R$2600",
        "Without yield": "R$12600",
        "With CDI yield": "R$12650",
      },
      {
        Month: "April 2026",
        Net: "R$3090",
        "Without yield": "R$15690",
        "With CDI yield": "R$15788",
      },
    ]);
  });

  it("names months in words: in full in the table, short on the axis with the year on the first tick", () => {
    render(
      <ProjectionChart
        data={[
          { ...march, month: "2026-03" },
          { ...april, month: "2027-11" },
        ]}
        goalTotal={0}
      />,
    );

    expect(readCaptionTable().map((r) => r.Month)).toEqual(["March 2026", "November 2027"]);
    expect(screen.getByTestId("line-chart").dataset.labels).toBe(JSON.stringify(["Mar 26", "Nov"]));
  });

  it("captions the table so the numbers are announced, not just the picture", () => {
    render(<ProjectionChart data={[march]} goalTotal={0} />);

    expect(screen.getByRole("table")).toHaveAccessibleName("Accumulated savings by month.");
    expect(screen.getByTestId("responsive-container")).toHaveAttribute("aria-hidden", "true");
  });

  it("shows the empty state instead of a headers-only table when there is nothing to project", () => {
    render(<ProjectionChart data={[]} goalTotal={45000} />);

    expect(screen.getByText("No projection data yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByTestId("line-chart")).not.toBeInTheDocument();
  });

  it("draws the goals reference line at the combined target, labelled with the amount", () => {
    render(<ProjectionChart data={[march, april]} goalTotal={90000} />);

    const line = screen.getByTestId("reference-line");
    expect(line.dataset.y).toBe("90000");
    expect(line.dataset.label).toBe("Goals R$90000");
    // Goals far above the savings stretch the axis instead of vanishing.
    expect(line.dataset.overflow).toBe("extendDomain");
    expect(screen.getByTestId("y-axis").dataset.domain).toBe(JSON.stringify([0, 100000]));
    expect(line.dataset.font).toBe("12");
  });

  it("omits the goals reference line when no goal has a target", () => {
    render(<ProjectionChart data={[march, april]} goalTotal={0} />);

    expect(screen.queryByTestId("reference-line")).not.toBeInTheDocument();
  });

  it("writes the Y axis in compact currency in the UI's language, kept on phones too", () => {
    mockUseIsMobile.mockReturnValue(true);
    render(<ProjectionChart data={[march, april]} goalTotal={0} />);

    // English: "R$12.5K", not "R$ 13 mil" or "-R$5K".
    expect(screen.getByTestId("y-axis").textContent).toBe("R$0|R$12.5K|\u2212R$5K|R$90K");
    expect(screen.getByTestId("y-axis").dataset.hide).toBe("false");
    mockUseIsMobile.mockReturnValue(false);
  });

  it("runs tooltip values through the currency formatter and names the month in full", () => {
    render(<ProjectionChart data={[march, april]} goalTotal={0} />);

    expect(screen.getByTestId("tooltip")).toHaveTextContent("R$12650|March 2026");
  });

  it("draws the savings in ink and the yield band in the investments slate, never green", () => {
    render(<ProjectionChart data={[march, april]} goalTotal={0} />);

    expect(screen.getByTestId("line-cumulative").dataset.stroke).toBe("#15171c");
    const band = screen.getByTestId("area-cumulativeWithYield");
    expect(band.dataset.stroke).toBe("#7486a8");
    // At full strength: at half opacity the edge disappeared on the dark card.
    expect(band.dataset.strokeOpacity).toBeUndefined();
  });

  it("keeps each curve on its own series so the legend never mislabels a line", () => {
    render(<ProjectionChart data={[march, april]} goalTotal={0} />);

    expect(screen.getByTestId("line-cumulative").dataset.name).toBe("Without yield");
    // The yield is a light band under the line, not a second line hidden beneath it.
    expect(screen.getByTestId("area-cumulativeWithYield").dataset.name).toBe("With CDI yield");
  });

  it("shrinks the chart height on mobile", () => {
    const { unmount } = render(<ProjectionChart data={[march]} goalTotal={0} />);
    expect(screen.getByTestId("responsive-container").dataset.height).toBe("320");
    unmount();

    mockUseIsMobile.mockReturnValue(true);
    render(<ProjectionChart data={[march]} goalTotal={0} />);
    expect(screen.getByTestId("responsive-container").dataset.height).toBe("260");
    mockUseIsMobile.mockReturnValue(false);
  });
});
