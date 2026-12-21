import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SegmentedControl } from "./segmented-control";

const options = [
  { value: "EXPENSE", label: "Expense" },
  { value: "RECEIVABLE", label: "Income" },
];

describe("SegmentedControl", () => {
  it("is a radio group with the chosen option checked and in the tab order", () => {
    render(<SegmentedControl label="Type" options={options} value="EXPENSE" onChange={vi.fn()} />);
    expect(screen.getByRole("radiogroup", { name: "Type" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Expense" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Expense" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "Income" })).toHaveAttribute("tabindex", "-1");
  });

  it("chooses on click and with the arrow keys, wrapping around", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedControl label="Type" options={options} value="EXPENSE" onChange={onChange} />);
    await user.click(screen.getByRole("radio", { name: "Income" }));
    expect(onChange).toHaveBeenLastCalledWith("RECEIVABLE");

    // The value stays EXPENSE (onChange is a spy), so put focus back on Expense before each key.
    screen.getByRole("radio", { name: "Expense" }).focus();
    await user.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenLastCalledWith("RECEIVABLE");
    screen.getByRole("radio", { name: "Expense" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith("RECEIVABLE");
    screen.getByRole("radio", { name: "Expense" }).focus();
    await user.keyboard("{Enter}");
    // A real Enter clicks the focused option once; the arrow-key handler adds no call of its own.
    expect(onChange).toHaveBeenCalledTimes(4);
    expect(onChange).toHaveBeenLastCalledWith("EXPENSE");
  });
});
