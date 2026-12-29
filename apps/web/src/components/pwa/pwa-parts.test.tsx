import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UpdatePrompt } from "./update-prompt";
import { OfflineBanner } from "./offline-banner";
import { InstallStepsHint } from "./install-steps-hint";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID_FIREFOX = "Mozilla/5.0 (Android 15; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0";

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

describe("InstallStepsHint", () => {
  function onPhone(userAgent: string, standalone = false) {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
    vi.spyOn(navigator, "maxTouchPoints", "get").mockReturnValue(5);
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: standalone } as MediaQueryList);
  }

  it.each([
    ["an iPhone", IPHONE, "Tap Share, then Add to Home Screen."],
    [
      "Firefox on Android",
      ANDROID_FIREFOX,
      "Open the browser menu, then tap Install or Add to Home screen.",
    ],
  ])("says how to install on %s, until dismissed", async (_name, userAgent, steps) => {
    const user = userEvent.setup();
    onPhone(userAgent);
    const { unmount } = render(<InstallStepsHint />);
    expect(screen.getByText("Install Arcula")).toBeInTheDocument();
    expect(screen.getByText(steps)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    expect(screen.queryByText(steps)).not.toBeInTheDocument();
    unmount();

    render(<InstallStepsHint />);
    expect(screen.queryByText(steps)).not.toBeInTheDocument();
  });

  it("stays hidden in the installed app and on other platforms", () => {
    onPhone(IPHONE, true);
    const { unmount } = render(<InstallStepsHint />);
    expect(screen.queryByText("Install Arcula")).not.toBeInTheDocument();
    unmount();

    vi.restoreAllMocks();
    render(<InstallStepsHint />);
    expect(screen.queryByText("Install Arcula")).not.toBeInTheDocument();
  });
});
