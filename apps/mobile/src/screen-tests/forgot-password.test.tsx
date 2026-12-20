import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../test-utils";

const { resetPassword } = vi.hoisted(() => ({
  resetPassword: vi.fn(async () => ({ error: null })),
}));
vi.mock("@/lib/auth", () => ({
  AuthProvider: ({ children }: { children?: unknown }) => children,
  useAuth: () => ({ session: null, loading: false, resetPassword, signOut: vi.fn() }),
}));

import ForgotPasswordScreen from "../app/forgot-password";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ForgotPasswordScreen", () => {
  it("renders the email field and send button", () => {
    renderWithProviders(<ForgotPasswordScreen />);
    expect(screen.getByText("Arcula")).toBeTruthy();
    expect(screen.getByPlaceholderText("you@example.com")).toBeTruthy();
    expect(screen.getByText("Send reset link")).toBeTruthy();
  });

  it("calls resetPassword with the entered email on submit", () => {
    renderWithProviders(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    fireEvent.click(screen.getByText("Send reset link"));
    expect(resetPassword).toHaveBeenCalledWith("user@example.com");
  });

  it("shows the confirmation state after a successful send", async () => {
    renderWithProviders(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    fireEvent.click(screen.getByText("Send reset link"));

    await waitFor(() => {
      expect(screen.getByText("Check your email")).toBeTruthy();
    });
    expect(
      screen.getByText("If an account exists for that address, a reset link is on its way."),
    ).toBeTruthy();
    expect(screen.queryByPlaceholderText("you@example.com")).toBeNull();
    expect(screen.getByText("Back to sign in")).toBeTruthy();
  });
});
