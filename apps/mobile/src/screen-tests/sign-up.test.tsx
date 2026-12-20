import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../test-utils";

const { signUp } = vi.hoisted(() => ({ signUp: vi.fn(async () => ({ error: null })) }));
vi.mock("@/lib/auth", () => ({
  AuthProvider: ({ children }: { children?: unknown }) => children,
  useAuth: () => ({ session: null, loading: false, signUp, signOut: vi.fn() }),
}));

import SignUpScreen from "../app/sign-up";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SignUpScreen", () => {
  it("renders the email, password and confirm-password fields", () => {
    renderWithProviders(<SignUpScreen />);
    expect(screen.getByText("Arcula")).toBeTruthy();
    expect(screen.getByPlaceholderText("you@example.com")).toBeTruthy();
    // Two secure fields share the same placeholder (password + confirm).
    expect(screen.getAllByPlaceholderText("••••••••")).toHaveLength(2);
    expect(screen.getByText("Confirm password")).toBeTruthy();
  });

  it("shows a mismatch error and does not sign up when passwords differ", () => {
    renderWithProviders(<SignUpScreen />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    const [pw, confirm] = screen.getAllByPlaceholderText("••••••••");
    fireEvent.change(pw!, { target: { value: "longenough" } });
    fireEvent.change(confirm!, { target: { value: "different1" } });
    fireEvent.click(screen.getByText("Create account"));
    expect(screen.getByText("Passwords don't match.")).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("shows a too-short error when the password is under 8 characters", () => {
    renderWithProviders(<SignUpScreen />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    const [pw, confirm] = screen.getAllByPlaceholderText("••••••••");
    fireEvent.change(pw!, { target: { value: "short" } });
    fireEvent.change(confirm!, { target: { value: "short" } });
    fireEvent.click(screen.getByText("Create account"));
    expect(screen.getByText("Password must be at least 8 characters.")).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("calls signUp with the email and password when the form is valid", () => {
    renderWithProviders(<SignUpScreen />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    const [pw, confirm] = screen.getAllByPlaceholderText("••••••••");
    fireEvent.change(pw!, { target: { value: "longenough" } });
    fireEvent.change(confirm!, { target: { value: "longenough" } });
    fireEvent.click(screen.getByText("Create account"));
    expect(signUp).toHaveBeenCalledWith("user@example.com", "longenough");
  });
});
