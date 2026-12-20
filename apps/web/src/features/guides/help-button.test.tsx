import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { HelpButton } from "./help-button";
import { track } from "@/lib/analytics";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/lib/analytics", () => ({
  track: vi.fn(),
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

  it("opens the guide dialog, marks it seen and tracks the open", () => {
    render(<HelpButton guideKey="transactions" />);

    fireEvent.click(screen.getByRole("button", { name: "Help: Transactions" }));

    expect(screen.getByText("What you can do")).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("guide_opened", { feature: "transactions" });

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

  it("removes the nudge dot after the dialog is opened", () => {
    render(<HelpButton guideKey="transactions" />);
    const button = screen.getByRole("button", { name: "Help: Transactions" });
    expect(button.querySelector(".bg-primary")).toBeInTheDocument();

    fireEvent.click(button);
    expect(button.querySelector(".bg-primary")).not.toBeInTheDocument();
  });

  it("tracks guide_nudge_shown once when the dot first appears", () => {
    render(<HelpButton guideKey="transactions" />);
    expect(track).toHaveBeenCalledWith("guide_nudge_shown", { feature: "transactions" });
    expect(
      (track as unknown as ReturnType<typeof vi.fn>).mock.calls.filter(
        (c) => c[0] === "guide_nudge_shown",
      ),
    ).toHaveLength(1);
  });

  it("does NOT track guide_nudge_shown when the guide was already seen", () => {
    window.localStorage.setItem("arcula:guides:seen", JSON.stringify(["transactions"]));
    render(<HelpButton guideKey="transactions" />);
    expect(track).not.toHaveBeenCalledWith("guide_nudge_shown", { feature: "transactions" });
  });

  it("tracks guide_nudge_converted when an unseen (nudged) guide is opened", () => {
    render(<HelpButton guideKey="transactions" />);
    fireEvent.click(screen.getByRole("button", { name: "Help: Transactions" }));
    expect(track).toHaveBeenCalledWith("guide_nudge_converted", { feature: "transactions" });
  });

  it("does NOT track guide_nudge_converted when the guide was already seen", () => {
    window.localStorage.setItem("arcula:guides:seen", JSON.stringify(["transactions"]));
    render(<HelpButton guideKey="transactions" />);
    fireEvent.click(screen.getByRole("button", { name: "Help: Transactions" }));
    expect(track).not.toHaveBeenCalledWith("guide_nudge_converted", { feature: "transactions" });
  });
});
