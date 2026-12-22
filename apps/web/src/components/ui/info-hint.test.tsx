import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithUser } from "@/test-utils";
import { InfoHint } from "./info-hint";

describe("InfoHint", () => {
  it("names the button after the term and describes it with the explanation", () => {
    renderWithUser(<InfoHint text="What is left after the fixed costs." label="Allowance" />);
    const button = screen.getByRole("button", { name: "About Allowance" });
    expect(button).toHaveAccessibleDescription("What is left after the fixed costs.");
  });

  it("falls back to a generic name without a label", () => {
    renderWithUser(<InfoHint text="Explained." />);
    expect(screen.getByRole("button", { name: "More information" })).toBeInTheDocument();
  });

  it("gives the button a 24px target (44px under touch) without growing its 16px slot", () => {
    renderWithUser(<InfoHint text="Explained." label="Term" className="mt-px" />);
    const button = screen.getByRole("button", { name: "About Term" });
    // WCAG 2.5.8: at least 24×24 CSS px; a coarse pointer gets 44×44.
    expect(button).toHaveClass("size-6", "pointer-coarse:size-11", "absolute");
    // The slot in the layout stays 16px and carries the caller's classes.
    const slot = button.parentElement!;
    expect(slot).toHaveClass("h-4", "w-4", "relative", "mt-px");
    // The icon itself stays small.
    expect(button.querySelector("svg")).toHaveClass("h-3.5", "w-3.5");
  });
});
