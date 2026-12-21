import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UpdatePrompt } from "./update-prompt";
import { OfflineBanner } from "./offline-banner";
import { IosInstallHint } from "./ios-install-hint";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("UpdatePrompt", () => {
  it("reloads into the new version on click", async () => {
    const user = userEvent.setup();
    const onReload = vi.fn();
    render(<UpdatePrompt onReload={onReload} />);
    expect(screen.getByText("A new version is ready")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reload" }));
    expect(onReload).toHaveBeenCalled();
  });
});

describe("OfflineBanner", () => {
  it("shows only while the browser is offline", () => {
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    render(<OfflineBanner />);
    expect(screen.queryByText(/you're offline/i)).not.toBeInTheDocument();

    onLine.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByText(/you're offline/i)).toBeInTheDocument();

    onLine.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.queryByText(/you're offline/i)).not.toBeInTheDocument();
  });
});

describe("IosInstallHint", () => {
  function onIphone(standalone = false) {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE);
    vi.spyOn(navigator, "maxTouchPoints", "get").mockReturnValue(5);
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: standalone } as MediaQueryList);
  }

  it("tells Safari users on iOS how to install, until dismissed", async () => {
    const user = userEvent.setup();
    onIphone();
    const { unmount } = render(<IosInstallHint />);
    expect(screen.getByText("Tap Share, then Add to Home Screen.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
    unmount();

    render(<IosInstallHint />);
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
  });

  it("stays hidden in the installed app and on other platforms", () => {
    onIphone(true);
    const { unmount } = render(<IosInstallHint />);
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
    unmount();

    vi.restoreAllMocks();
    render(<IosInstallHint />);
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
  });
});
