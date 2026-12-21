import type { ComponentProps } from "react";
import { describe, it, expect, vi } from "vitest";
// eslint-disable-next-line no-restricted-imports -- user-event cannot drive a native color input
import { fireEvent } from "@testing-library/react";
import { render, screen } from "@testing-library/react";
import { ColorPicker } from "./color-picker";
import { renderWithUser } from "@/test-utils";

/** Names the swatch the way every form does: a sibling <Label htmlFor> on its id. */
function renderLabelled(props: Omit<ComponentProps<typeof ColorPicker>, "id">) {
  return render(
    <>
      <label htmlFor="swatch">Swatch</label>
      <ColorPicker id="swatch" {...props} />
    </>,
  );
}

function swatch() {
  return screen.getByLabelText<HTMLInputElement>("Swatch", { selector: 'input[type="color"]' });
}

describe("ColorPicker", () => {
  it("shows the current hex in the text field", () => {
    render(<ColorPicker value="#ff0000" onChange={vi.fn()} ariaLabel="Color" />);
    expect(screen.getByLabelText("Color")).toHaveValue("#ff0000");
  });

  it("calls onChange when typing a hex", async () => {
    const onChange = vi.fn();
    const { user } = renderWithUser(
      <ColorPicker value="#ff0000" onChange={onChange} ariaLabel="Color" />,
    );
    // onChange is a spy, so the value never updates: replace it in one change event.
    await user.tripleClick(screen.getByLabelText("Color"));
    await user.paste("#00ff00");
    expect(onChange).toHaveBeenCalledWith("#00ff00");
  });

  it("syncs the swatch to a valid hex value", () => {
    renderLabelled({ value: "#abcdef", onChange: vi.fn() });
    expect(swatch().value).toBe("#abcdef");
  });

  it("falls the swatch back to the default for a partial/invalid hex", () => {
    renderLabelled({ value: "#ab", onChange: vi.fn() });
    expect(swatch().value).toBe("#6366f1");
  });

  it("propagates swatch changes through onChange", () => {
    const onChange = vi.fn();
    renderLabelled({ value: "#ff0000", onChange });
    fireEvent.change(swatch(), { target: { value: "#123456" } });
    expect(onChange).toHaveBeenCalledWith("#123456");
  });
});
