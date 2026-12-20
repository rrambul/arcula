import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { IconReceipt } from "@tabler/icons-react";
import { StatTile } from "./stat-tile";

const TONE = "bg-blue-100 text-blue-700";

describe("StatTile", () => {
  it("renders the label, value and tone on the icon chip", () => {
    const { container } = render(
      <StatTile icon={IconReceipt} tone={TONE} label="Active" value={3} />,
    );

    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("3")).toHaveClass("text-lg", "font-bold", "leading-tight");
    expect(container.querySelector(".bg-blue-100")).toBeInTheDocument();
  });

  it("shows a hint button and a footnote only when given", () => {
    const { rerender } = render(
      <StatTile icon={IconReceipt} tone={TONE} label="Active" value="1" />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    rerender(
      <StatTile
        icon={IconReceipt}
        tone={TONE}
        label="Active"
        value="1"
        hint="What this means"
        sub="2 items"
      />,
    );
    expect(screen.getByRole("button", { name: "About Active" })).toHaveAccessibleDescription(
      "What this means",
    );
    expect(screen.getByText("2 items")).toBeInTheDocument();
  });

  it("keeps a tight line height on every value, whatever its size", () => {
    render(
      <StatTile
        icon={IconReceipt}
        tone={TONE}
        label="Total"
        value="R$ 1,00"
        shrinkOnPhone
        tabularNums
      />,
    );

    const value = screen.getByText("R$ 1,00");
    expect(value).toHaveClass("text-base", "sm:text-lg", "tabular-nums", "leading-tight");
  });

  it("passes className to the card", () => {
    const { container } = render(
      <StatTile
        icon={IconReceipt}
        tone={TONE}
        label="Total"
        value="1"
        className="hover:shadow-md"
      />,
    );
    expect(container.firstElementChild).toHaveClass("hover:shadow-md");
  });
});
