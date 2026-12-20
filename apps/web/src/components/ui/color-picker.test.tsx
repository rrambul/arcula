import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ColorPicker } from "./color-picker";

function swatchOf(container: HTMLElement) {
  return container.querySelector('input[type="color"]') as HTMLInputElement;
}

describe("ColorPicker", () => {
  it("shows the current hex in the text field", () => {
    render(<ColorPicker value="#ff0000" onChange={vi.fn()} ariaLabel="Color" />);
    expect(screen.getByLabelText("Color")).toHaveValue("#ff0000");
  });

  it("calls onChange when typing a hex", () => {
    const onChange = vi.fn();
    render(<ColorPicker value="#ff0000" onChange={onChange} ariaLabel="Color" />);
    fireEvent.change(screen.getByLabelText("Color"), { target: { value: "#00ff00" } });
    expect(onChange).toHaveBeenCalledWith("#00ff00");
  });

  it("syncs the swatch to a valid hex value", () => {
    const { container } = render(<ColorPicker value="#abcdef" onChange={vi.fn()} />);
    expect(swatchOf(container).value).toBe("#abcdef");
  });

  it("falls the swatch back to the default for a partial/invalid hex", () => {
    const { container } = render(<ColorPicker value="#ab" onChange={vi.fn()} />);
    expect(swatchOf(container).value).toBe("#6366f1");
  });

  it("propagates swatch changes through onChange", () => {
    const onChange = vi.fn();
    const { container } = render(<ColorPicker value="#ff0000" onChange={onChange} />);
    fireEvent.change(swatchOf(container), { target: { value: "#123456" } });
    expect(onChange).toHaveBeenCalledWith("#123456");
  });
});
