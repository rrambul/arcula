import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { ChipSelect, DateField, EmojiField, MultiChipSelect } from "./forms";
import { renderWithProviders } from "../test-utils";

describe("DateField", () => {
  it("shows an invalid hint for a malformed date", () => {
    renderWithProviders(<DateField label="Date" value="2026-13-40" onChange={vi.fn()} />);
    expect(screen.getByText("Use the format YYYY-MM-DD.")).toBeTruthy();
  });

  it("calls onChange when pressing Today", () => {
    const onChange = vi.fn();
    renderWithProviders(<DateField label="Date" value="" onChange={onChange} />);
    fireEvent.click(screen.getByText("Today"));
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/\d{4}-\d{2}-\d{2}/));
  });
});

describe("ChipSelect", () => {
  const options = [
    { value: "a", label: "First" },
    { value: "b", label: "Second" },
  ];

  it("renders the options and reports selection", () => {
    const onChange = vi.fn();
    renderWithProviders(<ChipSelect value="a" options={options} onChange={onChange} />);
    expect(screen.getByText("First")).toBeTruthy();
    expect(screen.getByText("Second")).toBeTruthy();
    fireEvent.click(screen.getByText("Second"));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("renders a None chip and reports null when allowNone", () => {
    const onChange = vi.fn();
    renderWithProviders(<ChipSelect value="a" options={options} onChange={onChange} allowNone />);
    fireEvent.click(screen.getByText("None"));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe("MultiChipSelect", () => {
  const options = [
    { value: "a", label: "First" },
    { value: "b", label: "Second" },
  ];

  it("adds a value when toggling an unselected chip", () => {
    const onChange = vi.fn();
    renderWithProviders(<MultiChipSelect values={["a"]} options={options} onChange={onChange} />);
    fireEvent.click(screen.getByText("Second"));
    expect(onChange).toHaveBeenCalledWith(["a", "b"]);
  });

  it("removes a value when toggling a selected chip", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <MultiChipSelect values={["a", "b"]} options={options} onChange={onChange} />,
    );
    fireEvent.click(screen.getByText("First"));
    expect(onChange).toHaveBeenCalledWith(["b"]);
  });
});

describe("EmojiField", () => {
  it("renders the emoji grid and reports the picked glyph", () => {
    const onChange = vi.fn();
    renderWithProviders(<EmojiField label="Icon" value="" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("Emoji 💰"));
    expect(onChange).toHaveBeenCalledWith("💰");
  });
});
