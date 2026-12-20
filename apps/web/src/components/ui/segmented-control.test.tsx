import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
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

  it("chooses on click and with the arrow keys, wrapping around", () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="Type" options={options} value="EXPENSE" onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Income" }));
    expect(onChange).toHaveBeenLastCalledWith("RECEIVABLE");

    fireEvent.keyDown(screen.getByRole("radio", { name: "Expense" }), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("RECEIVABLE");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Expense" }), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("RECEIVABLE");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Expense" }), { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(3);
  });
});
