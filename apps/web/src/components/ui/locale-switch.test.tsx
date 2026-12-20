import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LocaleSwitch } from "./locale-switch";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

describe("LocaleSwitch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.cookie = "locale=;path=/;max-age=0";
  });

  it("marks the current language (the test locale is en)", () => {
    render(<LocaleSwitch />);
    expect(screen.getByRole("group", { name: "Language" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^EN/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^PT/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("saves the other language and re-renders the page in it", () => {
    render(<LocaleSwitch />);
    fireEvent.click(screen.getByRole("button", { name: "PT, Português (Brasil)" }));

    expect(document.cookie).toContain("locale=pt-BR");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("does nothing for the language already in use", () => {
    render(<LocaleSwitch />);
    fireEvent.click(screen.getByRole("button", { name: /^EN/ }));
    expect(refresh).not.toHaveBeenCalled();
  });
});
