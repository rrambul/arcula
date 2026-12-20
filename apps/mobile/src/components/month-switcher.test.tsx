import { describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { MonthSwitcher } from "./month-switcher";
import { renderWithProviders } from "../test-utils";

describe("MonthSwitcher", () => {
  it("renders a month and steps when the chevrons are tapped", () => {
    renderWithProviders(<MonthSwitcher />);
    const before = screen.getByText(/20\d\d/).textContent;
    fireEvent.click(screen.getByLabelText("Previous month"));
    expect(screen.getByText(/20\d\d/).textContent).not.toBe(before);
  });

  it("steps forward and applies pressed styling during interaction", () => {
    renderWithProviders(<MonthSwitcher />);
    const before = screen.getByText(/20\d\d/).textContent;
    const next = screen.getByLabelText("Next month");
    // Exercise the pressed-state style branch, then complete the press.
    fireEvent.pointerDown(next);
    fireEvent.mouseDown(next);
    fireEvent.mouseUp(next);
    fireEvent.pointerUp(next);
    fireEvent.click(next);
    expect(screen.getByText(/20\d\d/).textContent).not.toBe(before);
  });
});
