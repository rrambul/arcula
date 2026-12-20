import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { IconWallet as Wallet } from "@tabler/icons-react";
import { SectionHeading } from "./section-heading";
import { ChartCard } from "./chart-card";

describe("SectionHeading", () => {
  it("renders the title, description and action", () => {
    render(
      <SectionHeading
        icon={Wallet}
        title="This month"
        description="Where it stands"
        action={<button>Go</button>}
      />,
    );

    expect(screen.getByRole("heading", { level: 2, name: "This month" })).toBeInTheDocument();
    expect(screen.getByText("Where it stands")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
  });
});

describe("ChartCard", () => {
  it("frames its chart under a title and description", () => {
    render(
      <ChartCard title="Trend" description="Six months">
        <div>chart</div>
      </ChartCard>,
    );

    expect(screen.getByText("Trend")).toBeInTheDocument();
    expect(screen.getByText("Six months")).toBeInTheDocument();
    expect(screen.getByText("chart")).toBeInTheDocument();
  });
});
