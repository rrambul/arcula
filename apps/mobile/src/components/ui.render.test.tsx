import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { Badge, Button, Money, ProgressBar, Segmented } from "./ui";
import { renderWithProviders } from "../test-utils";

describe("Button", () => {
  it("renders the label and handles press", () => {
    const onPress = vi.fn();
    renderWithProviders(<Button label="Tap me" onPress={onPress} />);
    fireEvent.click(screen.getByText("Tap me"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not fire when disabled", () => {
    const onPress = vi.fn();
    renderWithProviders(<Button label="Nope" onPress={onPress} disabled />);
    fireEvent.click(screen.getByText("Nope"));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("Money", () => {
  it("formats the value as currency", () => {
    renderWithProviders(<Money value={1234.5} />);
    expect(screen.getByText(/1.234/)).toBeTruthy();
  });
});

describe("Badge", () => {
  it("renders its label", () => {
    renderWithProviders(<Badge label="PAID" />);
    expect(screen.getByText("PAID")).toBeTruthy();
  });
});

describe("Segmented", () => {
  it("renders options and reports selection changes", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <Segmented
        value="a"
        onChange={onChange}
        options={[
          { value: "a", label: "First" },
          { value: "b", label: "Second" },
        ]}
      />,
    );
    fireEvent.click(screen.getByText("Second"));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("ProgressBar", () => {
  it("renders without crashing across states", () => {
    expect(() => renderWithProviders(<ProgressBar value={50} />)).not.toThrow();
    expect(() => renderWithProviders(<ProgressBar value={120} over />)).not.toThrow();
  });
});
