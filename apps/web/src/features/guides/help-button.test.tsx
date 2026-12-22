import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelpButton } from "./help-button";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("HelpButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("returns null for an unknown guide key", () => {
    const { container } = render(<HelpButton guideKey="nope" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a labelled help button without opening the dialog", () => {
    render(<HelpButton guideKey="transactions" />);

    expect(screen.getByRole("button", { name: "Help: Transactions" })).toBeInTheDocument();
    expect(screen.queryByText("What you can do")).not.toBeInTheDocument();
  });

  it("opens the guide dialog and marks it seen", async () => {
    const user = userEvent.setup();
    render(<HelpButton guideKey="transactions" />);

    await user.click(screen.getByRole("button", { name: "Help: Transactions" }));

    expect(screen.getByText("What you can do")).toBeInTheDocument();

    const raw = window.localStorage.getItem("arcula:guides:seen");
    expect(JSON.parse(raw!)).toContain("transactions");
  });

  it("shows the first-run nudge dot when the guide is unseen and nudges enabled", () => {
    render(<HelpButton guideKey="transactions" />);
    const button = screen.getByRole("button", { name: "Help: Transactions" });
    expect(button.querySelector(".bg-primary")).toBeInTheDocument();
  });

  it("hides the nudge dot once the guide has been seen", () => {
    window.localStorage.setItem("arcula:guides:seen", JSON.stringify(["transactions"]));
    render(<HelpButton guideKey="transactions" />);
    const button = screen.getByRole("button", { name: "Help: Transactions" });
    expect(button.querySelector(".bg-primary")).not.toBeInTheDocument();
  });

  it("hides the nudge dot when nudges are disabled", () => {
    window.localStorage.setItem("arcula:guides:nudges", "false");
    render(<HelpButton guideKey="transactions" />);
    const button = screen.getByRole("button", { name: "Help: Transactions" });
    expect(button.querySelector(".bg-primary")).not.toBeInTheDocument();
  });

  it("removes the nudge dot after the dialog is opened", async () => {
    const user = userEvent.setup();
    render(<HelpButton guideKey="transactions" />);
    const button = screen.getByRole("button", { name: "Help: Transactions" });
    expect(button.querySelector(".bg-primary")).toBeInTheDocument();

    await user.click(button);
    expect(button.querySelector(".bg-primary")).not.toBeInTheDocument();
  });

  it("offers the tour of a page that has one, next to its help, without starting it", () => {
    render(<HelpButton guideKey="installments" />);
    expect(screen.getByRole("button", { name: "Take the tour" })).toBeInTheDocument();
    expect(screen.queryByTestId("tour-overlay")).not.toBeInTheDocument();
  });

  it("offers no tour on a page without one", () => {
    render(<HelpButton guideKey="transactions" />);
    expect(screen.queryByRole("button", { name: "Take the tour" })).not.toBeInTheDocument();
  });
});
