import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PageHeader } from "./page-header";

describe("PageHeader", () => {
  it("renders title", () => {
    render(<PageHeader title="Transactions" />);
    expect(screen.getByText("Transactions")).toBeInTheDocument();
  });

  it("renders description when provided", () => {
    render(<PageHeader title="Transactions" description="Manage your monthly finances" />);
    expect(screen.getByText("Manage your monthly finances")).toBeInTheDocument();
  });

  it("does not render description when omitted", () => {
    render(<PageHeader title="Transactions" />);
    const desc = document.querySelector(".text-muted-foreground");
    expect(desc).not.toBeInTheDocument();
  });

  it("renders children in action area", () => {
    render(
      <PageHeader title="Test">
        <button>Add Item</button>
      </PageHeader>,
    );
    expect(screen.getByText("Add Item")).toBeInTheDocument();
  });

  it("applies responsive layout classes", () => {
    const { container } = render(<PageHeader title="Test" />);
    const header = container.firstElementChild!;
    expect(header.className).toContain("flex-col");
    expect(header.className).toContain("sm:flex-row");
  });

  it("applies responsive title sizing", () => {
    render(<PageHeader title="Test" />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.className).toContain("text-2xl");
    expect(heading.className).toContain("sm:text-3xl");
  });

  it("merges custom className", () => {
    const { container } = render(<PageHeader title="Test" className="mt-8" />);
    expect(container.firstElementChild!.className).toContain("mt-8");
  });
});
