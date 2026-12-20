import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AnimatedNumber } from "./animated-number";

describe("AnimatedNumber", () => {
  it("renders the final value immediately when motion is unsupported (jsdom)", () => {
    render(<AnimatedNumber value={2000} />);
    expect(screen.getByText("2000")).toBeInTheDocument();
  });

  it("applies the format function", () => {
    render(<AnimatedNumber value={1500} format={(n) => `R$${n}`} />);
    expect(screen.getByText("R$1500")).toBeInTheDocument();
  });

  it("forwards className to the span", () => {
    const { container } = render(<AnimatedNumber value={1} className="text-xl" />);
    expect(container.querySelector("span")).toHaveClass("text-xl");
  });
});
