import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BetaNotice } from "./beta-notice";

// IS_BETA is read inside the mount effect; a hoisted mutable lets each test flip
// it before rendering. A getter keeps the binding live.
const betaState = vi.hoisted(() => ({ value: true }));
vi.mock("@/lib/app-version", () => ({
  get IS_BETA() {
    return betaState.value;
  },
}));

const STORAGE_KEY = "arcula.beta-notice.dismissed";

describe("BetaNotice", () => {
  beforeEach(() => {
    betaState.value = true;
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("shows the beta banner when in beta and not previously dismissed", () => {
    render(<BetaNotice />);
    expect(screen.getByText(/Arcula is in beta/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
  });

  it("dismisses, persists the choice, and hides the banner", async () => {
    const user = userEvent.setup();
    render(<BetaNotice />);
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText(/Arcula is in beta/)).not.toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("1");
  });

  it("stays hidden when a previous dismissal is stored", () => {
    window.localStorage.setItem(STORAGE_KEY, "1");
    render(<BetaNotice />);
    expect(screen.queryByText(/Arcula is in beta/)).not.toBeInTheDocument();
  });

  it("renders nothing outside of beta builds", () => {
    betaState.value = false;
    const { container } = render(<BetaNotice />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(/Arcula is in beta/)).not.toBeInTheDocument();
  });
});
