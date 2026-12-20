import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { FundGoalProgress } from "./fund-goal-progress";

describe("FundGoalProgress", () => {
  it("shows the monthly pace with the deadline's month and year", () => {
    render(
      <FundGoalProgress
        name="Trip"
        totalAmount={1000}
        targetAmount={7000}
        deadline="2099-06-30T00:00:00.000Z"
        pace={{ amount: 1000, deadline: "2099-06-30T00:00:00.000Z" }}
        onAdjustDeadline={vi.fn()}
      />,
    );
    expect(screen.getByText(/^Save R\$\s1\.000,00\/month until June 2099$/)).toBeInTheDocument();
  });

  it("shows no pace when there is none to show", () => {
    render(
      <FundGoalProgress
        name="Trip"
        totalAmount={1000}
        targetAmount={7000}
        deadline={null}
        pace={null}
        onAdjustDeadline={vi.fn()}
      />,
    );
    expect(screen.queryByText(/\/month until/)).not.toBeInTheDocument();
  });
});
