import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CookieConsent } from "./cookie-consent";

describe("CookieConsent", () => {
  beforeEach(() => localStorage.clear());

  it("shows the notice when no consent is stored and hides it on accept", () => {
    render(<CookieConsent />);
    expect(screen.getByRole("region", { name: /cookie/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /got it/i }));

    expect(screen.queryByRole("region", { name: /cookie/i })).not.toBeInTheDocument();
    expect(localStorage.getItem("arcula-cookie-consent")).toBe("1");
  });

  it("stays hidden when consent was already given", () => {
    localStorage.setItem("arcula-cookie-consent", "1");
    render(<CookieConsent />);
    expect(screen.queryByRole("region", { name: /cookie/i })).not.toBeInTheDocument();
  });
});
