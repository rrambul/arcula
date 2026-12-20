import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthShell } from "./auth-shell";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

/**
 * The global next-intl mock loads the real en.json and returns the raw key when
 * a translation is missing. So this render doubles as a guard that every key
 * the brand panel references actually exists — a missing one would surface as
 * the literal key (the "landing.heroTitleLine1" bug) instead of copy.
 */
describe("AuthShell", () => {
  it("resolves all of its panel translations (no raw i18n keys leak through)", () => {
    render(
      <AuthShell title="Welcome back" subtitle="Sign in to continue">
        <div>form</div>
      </AuthShell>,
    );

    expect(screen.getByText("Still available to spend")).toBeInTheDocument();
    expect(screen.getByText(/sets aside your investing and fixed bills first/)).toBeInTheDocument();
    for (const key of [
      "heroTitleLine1",
      "heroTitleLine2",
      "footerTagline",
      "panelCaption",
      "pace",
    ]) {
      expect(screen.queryByText(new RegExp(key))).not.toBeInTheDocument();
    }
  });

  it("makes the page title the first heading, and keeps the controls after the form", () => {
    render(
      <AuthShell title="Welcome back" subtitle="Sign in to continue">
        <input aria-label="Email" />
      </AuthShell>,
    );

    const headings = screen.getAllByRole("heading");
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Welcome back");

    const email = screen.getByLabelText("Email");
    const theme = screen.getByRole("button", { name: "Toggle theme" });
    expect(email.compareDocumentPosition(theme) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("group", { name: "Language" })).toBeInTheDocument();
  });

  it("links the logo with a full page load, not a client navigation", () => {
    render(
      <AuthShell title="Welcome back" subtitle="Sign in to continue">
        <div>form</div>
      </AuthShell>,
    );

    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveAttribute("href", "/");
    }
  });

  it("moves focus to the heading when the page changes state, not on first render", () => {
    const { rerender } = render(
      <AuthShell view="form" title="Reset your password" subtitle="…">
        <div>form</div>
      </AuthShell>,
    );
    expect(screen.getByRole("heading")).not.toHaveFocus();

    rerender(
      <AuthShell view="sent" title="Check your email" subtitle="…">
        <div>sent</div>
      </AuthShell>,
    );
    expect(screen.getByRole("heading", { name: "Check your email" })).toHaveFocus();
  });
});
