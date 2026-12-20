import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { Fab } from "./fab";
import { renderWithProviders } from "../test-utils";

describe("Fab", () => {
  it("calls onPress when tapped", () => {
    const onPress = vi.fn();
    renderWithProviders(<Fab onPress={onPress} label="Add transaction" />);
    fireEvent.click(screen.getByLabelText("Add transaction"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("defaults its accessibility label to Add", () => {
    renderWithProviders(<Fab onPress={vi.fn()} />);
    expect(screen.getByLabelText("Add")).toBeTruthy();
  });
});
