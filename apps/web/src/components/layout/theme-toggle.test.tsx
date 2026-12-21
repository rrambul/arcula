import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "./theme-toggle";

const mockSetTheme = vi.fn();

import { useTheme } from "next-themes";
const mockUseTheme = vi.mocked(useTheme);

beforeEach(() => {
  vi.clearAllMocks();
  mockUseTheme.mockReturnValue({
    resolvedTheme: "light",
    setTheme: mockSetTheme,
    theme: "light",
    themes: ["light", "dark"],
    systemTheme: "light",
    forcedTheme: undefined,
  });
});

describe("ThemeToggle", () => {
  it("renders Dark label when in light theme", () => {
    render(<ThemeToggle />);
    expect(screen.getByText("Dark")).toBeInTheDocument();
  });

  it("renders Light label when in dark theme", () => {
    mockUseTheme.mockReturnValue({
      resolvedTheme: "dark",
      setTheme: mockSetTheme,
      theme: "dark",
      themes: ["light", "dark"],
      systemTheme: "light",
      forcedTheme: undefined,
    });
    render(<ThemeToggle />);
    expect(screen.getByText("Light")).toBeInTheDocument();
  });

  it("toggles from light to dark on click", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.click(screen.getByRole("button"));
    expect(mockSetTheme).toHaveBeenCalledWith("dark");
  });

  it("toggles from dark to light on click", async () => {
    const user = userEvent.setup();
    mockUseTheme.mockReturnValue({
      resolvedTheme: "dark",
      setTheme: mockSetTheme,
      theme: "dark",
      themes: ["light", "dark"],
      systemTheme: "light",
      forcedTheme: undefined,
    });
    render(<ThemeToggle />);
    await user.click(screen.getByRole("button"));
    expect(mockSetTheme).toHaveBeenCalledWith("light");
  });

  it("hides label when collapsed", () => {
    render(<ThemeToggle collapsed />);
    expect(screen.queryByText("Dark")).not.toBeInTheDocument();
  });

  it("names the icon-only button", () => {
    render(<ThemeToggle collapsed />);
    expect(screen.getByRole("button", { name: "Toggle theme" })).toBeInTheDocument();
  });

  // WCAG 2.5.3: the text a sighted user reads is the name a voice user says.
  it("is named by its visible text when the label shows", () => {
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Dark" })).toBeInTheDocument();
  });
});
