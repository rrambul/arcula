import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MonthSelector } from "./month-selector";
import { currentMonth, shiftMonth, useMonthStore } from "@/lib/stores/month-store";

function selected() {
  return useMonthStore.getState().picked;
}

const prev = () => screen.getByRole("button", { name: "Previous month" });
const next = () => screen.getByRole("button", { name: "Next month" });

describe("MonthSelector", () => {
  beforeEach(() => {
    useMonthStore.setState({ picked: "2026-06" });
  });

  it("writes the month out with only its first letter uppercased", () => {
    render(<MonthSelector />);

    expect(screen.getByText("June 2026")).toBeInTheDocument();
    expect(screen.getByText("June 2026")).toHaveAttribute("aria-live", "polite");
  });

  it("navigates to the previous and next month", async () => {
    const user = userEvent.setup();
    render(<MonthSelector />);

    await user.click(prev());
    expect(selected()).toBe("2026-05");
    expect(screen.getByText("May 2026")).toBeInTheDocument();

    await user.click(next());
    await user.click(next());
    expect(selected()).toBe("2026-07");
  });

  it("has mobile-friendly touch targets (min 44px) that relax from sm up", () => {
    render(<MonthSelector />);

    for (const button of [prev(), next()]) {
      expect(button.className).toContain("min-h-11");
      expect(button.className).toContain("min-w-11");
      expect(button.className).toContain("sm:min-h-0");
      expect(button.className).toContain("sm:min-w-0");
    }
  });

  it("handles year rollover both ways", async () => {
    const user = userEvent.setup();
    useMonthStore.setState({ picked: "2026-01" });
    render(<MonthSelector />);

    await user.click(prev());
    expect(selected()).toBe("2025-12");
    await user.click(next());
    expect(selected()).toBe("2026-01");
  });

  it("steps the month with [ and ], but not while typing", async () => {
    const user = userEvent.setup();
    render(
      <>
        <MonthSelector />
        <input aria-label="field" />
      </>,
    );

    await user.keyboard("]");
    expect(selected()).toBe("2026-07");
    // "[[" is user-event's escape for a literal "[" key.
    await user.keyboard("[[[[");
    expect(selected()).toBe("2026-05");

    await user.click(screen.getByLabelText("field"));
    await user.keyboard("]");
    // Leave the field so the Ctrl+] below is ignored for the modifier, not for the typing.
    await user.click(document.body);
    await user.keyboard("{Control>}]{/Control}");
    expect(selected()).toBe("2026-05");
  });

  it("offers a way back to the current month once you move away", async () => {
    const user = userEvent.setup();
    useMonthStore.setState({ picked: shiftMonth(currentMonth(), -2) });
    render(<MonthSelector />);

    await user.click(screen.getByRole("button", { name: "This month" }));
    expect(selected()).toBe(currentMonth());
    expect(screen.queryByRole("button", { name: "This month" })).not.toBeInTheDocument();
  });

  it("starts on the current month until one is picked", () => {
    useMonthStore.setState({ picked: null });
    render(<MonthSelector />);

    const now = new Date();
    const label = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(now);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "This month" })).not.toBeInTheDocument();
  });
});
