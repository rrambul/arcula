import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { Pwa } from "./pwa";

beforeEach(() => {
  sessionStorage.clear();
});

function fireInstallable() {
  const e = new Event("beforeinstallprompt") as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: string }>;
  };
  e.prompt = vi.fn().mockResolvedValue(undefined);
  e.userChoice = Promise.resolve({ outcome: "accepted" });
  act(() => {
    window.dispatchEvent(e);
  });
  return e;
}

describe("Pwa", () => {
  it("renders nothing until the app is installable", () => {
    const { container } = render(<Pwa />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the install banner on beforeinstallprompt and installs on click", () => {
    render(<Pwa />);
    const e = fireInstallable();
    expect(screen.getByText("Install Arcula")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^install$/i }));
    expect(e.prompt).toHaveBeenCalled();
  });

  it("can be dismissed and persists the dismissal for the session", () => {
    render(<Pwa />);
    fireInstallable();
    fireEvent.click(screen.getByRole("button", { name: /dismiss/i }));
    expect(screen.queryByText("Install Arcula")).not.toBeInTheDocument();
    expect(sessionStorage.getItem("arcula:install-dismissed")).toBe("1");
  });
});
