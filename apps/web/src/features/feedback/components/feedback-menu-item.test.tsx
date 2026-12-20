import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FeedbackMenuItem } from "./feedback-menu-item";
import { ISSUES_URL } from "../lib/issues-url";

describe("FeedbackMenuItem", () => {
  it("links to the issue tracker in a new tab", () => {
    render(<FeedbackMenuItem />);
    const link = screen.getByRole("link", { name: "Report an issue" });
    expect(link).toHaveAttribute("href", ISSUES_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("keeps an accessible name when the sidebar is collapsed", () => {
    render(<FeedbackMenuItem collapsed />);
    expect(screen.getByRole("link", { name: "Report an issue" })).toBeInTheDocument();
    expect(screen.queryByText("Report an issue")).not.toBeInTheDocument();
  });
});
