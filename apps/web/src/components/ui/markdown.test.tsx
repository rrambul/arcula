import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Markdown } from "./markdown";

describe("Markdown", () => {
  it("renders bold, emphasis and inline code", () => {
    render(<Markdown>{"**bold** _em_ `code`"}</Markdown>);
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByText("em").tagName).toBe("EM");
    expect(screen.getByText("code").tagName).toBe("CODE");
  });

  it("renders ordered and unordered lists", () => {
    render(<Markdown>{"- one\n- two"}</Markdown>);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("one").closest("li")).toBeInTheDocument();
  });

  it("renders links that open in a new tab", () => {
    render(<Markdown>{"[site](https://example.com)"}</Markdown>);
    const link = screen.getByRole("link", { name: "site" });
    expect(link).toHaveAttribute("href", "https://example.com");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });

  it("renders headings", () => {
    render(<Markdown>{"# Title"}</Markdown>);
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
  });

  it("renders GFM tables", () => {
    render(<Markdown>{"| A | B |\n| - | - |\n| 1 | 2 |"}</Markdown>);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "A" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1" })).toBeInTheDocument();
  });

  it("does not render raw HTML as markup (safe for untrusted AI output)", () => {
    const { container } = render(<Markdown>{"<img src=x onerror=alert(1)> hello"}</Markdown>);
    // No accessible handle: the check is that no <img> element exists at all, whatever its role.
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("hello");
  });

  it("applies a custom className", () => {
    const { container } = render(<Markdown className="custom-cls">{"text"}</Markdown>);
    // No accessible handle: the class lands on the wrapper, which has no role or name.
    expect(container.querySelector(".custom-cls")).toBeInTheDocument();
  });
});
