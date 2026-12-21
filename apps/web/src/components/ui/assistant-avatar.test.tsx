import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { AssistantAvatar } from "./assistant-avatar";

describe("AssistantAvatar", () => {
  it("renders each expression without crashing", () => {
    for (const expression of ["idle", "thinking", "happy"] as const) {
      const { container, unmount } = render(<AssistantAvatar expression={expression} />);
      // No accessible handle: without a title the SVG is aria-hidden.
      expect(container.querySelector("svg")).toBeInTheDocument();
      unmount();
    }
  });

  it("is an accessible image with the given name when title is provided", () => {
    const { getByRole } = render(<AssistantAvatar title="Arcula" />);
    const svg = getByRole("img");
    expect(svg).toHaveAccessibleName("Arcula");
    // No accessible handle: the SVG <title> element itself has no role.
    expect(svg.querySelector("title")?.textContent).toBe("Arcula");
  });

  it("is decorative (aria-hidden) when no title is provided", () => {
    const { container } = render(<AssistantAvatar />);
    // No accessible handle: the test is that the SVG is aria-hidden.
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("role");
  });

  it("applies the requested size to width and height", () => {
    const { container } = render(<AssistantAvatar size={64} />);
    // No accessible handle: without a title the SVG is aria-hidden.
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("width", "64");
    expect(svg).toHaveAttribute("height", "64");
  });

  it("forwards className", () => {
    const { container } = render(<AssistantAvatar className="text-red-500" />);
    expect(container.querySelector("svg")).toHaveClass("text-red-500");
  });

  it("gates the thinking animation behind motion-safe", () => {
    const { container } = render(<AssistantAvatar expression="thinking" />);
    // No accessible handle: the animated parts are SVG shapes, found by their class.
    const animated = container.querySelectorAll('[class*="motion-safe:"]');
    expect(animated.length).toBeGreaterThan(0);
    // No raw, ungated animate-* utilities.
    expect(container.innerHTML).not.toMatch(/class="[^"]*\banimate-/);
  });
});
