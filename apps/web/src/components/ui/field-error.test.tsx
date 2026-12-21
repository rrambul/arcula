import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FieldError } from "./field-error";

describe("FieldError", () => {
  it("renders nothing without an error", () => {
    const { container } = render(<FieldError id="title-error" error={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the message under the id the field points at", () => {
    render(<FieldError id="title-error" error={{ message: "Title is required" }} />);
    const message = screen.getByText("Title is required");
    expect(message).toHaveAttribute("id", "title-error");
    expect(message).toHaveClass("text-sm", "text-destructive");
  });

  it("still renders the slot for an error without a message", () => {
    const { container } = render(<FieldError id="amount-error" error={{}} />);
    // No accessible handle: the empty slot has no text; the field finds it by this id.
    expect(container.querySelector("#amount-error")).toBeInTheDocument();
  });
});
