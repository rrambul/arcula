import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { renderWithUser } from "@/test-utils";
import { BetaNotice } from "./beta-notice";

// IS_BETA is read on render; a hoisted mutable lets each test flip it before
// rendering. A getter keeps the binding live.
const betaState = vi.hoisted(() => ({ value: true }));
vi.mock("@/lib/app-version", () => ({
  get IS_BETA() {
    return betaState.value;
  },
}));

const STORAGE_KEY = "arcula.beta-notice.dismissed";
const LONG = /Arcula is in beta — you may run into bugs/;
const SHORT = "Arcula is in beta: expect a few rough edges.";

describe("BetaNotice", () => {
  beforeEach(() => {
    betaState.value = true;
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("shows the beta banner when in beta and not previously dismissed", () => {
    render(<BetaNotice />);
    expect(screen.getByText(LONG)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
  });

  it("says it in one short line on phones and in full from sm up", () => {
    render(<BetaNotice />);
    expect(screen.getByText(SHORT)).toHaveClass("sm:hidden");
    expect(screen.getByText(LONG)).toHaveClass("hidden", "sm:inline");
  });

  it("gives the dismiss button a 24px target (44px under touch)", () => {
    render(<BetaNotice />);
    expect(screen.getByRole("button", { name: "Dismiss" })).toHaveClass(
      "size-6",
      "pointer-coarse:size-11",
    );
  });

  it("dismisses, persists the choice, and hides the banner", async () => {
    const { user } = renderWithUser(<BetaNotice />);
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText(LONG)).not.toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("1");
  });

  it("stays dismissed on the next page, which mounts it again", async () => {
    const { user, unmount } = renderWithUser(<BetaNotice />);
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    unmount();
    render(<BetaNotice />);
    expect(screen.queryByText(LONG)).not.toBeInTheDocument();
  });

  it("stays hidden when a previous dismissal is stored", () => {
    window.localStorage.setItem(STORAGE_KEY, "1");
    render(<BetaNotice />);
    expect(screen.queryByText(LONG)).not.toBeInTheDocument();
  });

  it("hides when another tab dismisses it", () => {
    render(<BetaNotice />);
    act(() => {
      window.localStorage.setItem(STORAGE_KEY, "1");
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    });
    expect(screen.queryByText(LONG)).not.toBeInTheDocument();
  });

  it("renders nothing outside of beta builds", () => {
    betaState.value = false;
    const { container } = render(<BetaNotice />);
    expect(container).toBeEmptyDOMElement();
  });
});
