import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { router } from "expo-router";
import { renderWithProviders } from "../test-utils";

const { signIn } = vi.hoisted(() => ({ signIn: vi.fn(async () => ({ error: null })) }));
vi.mock("@/lib/auth", () => ({
  AuthProvider: ({ children }: { children?: unknown }) => children,
  useAuth: () => ({ session: null, loading: false, signIn, signOut: vi.fn() }),
}));

import SignInScreen from "../app/sign-in";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SignInScreen", () => {
  it("renders the branded login form", () => {
    renderWithProviders(<SignInScreen />);
    expect(screen.getByText("Arcula")).toBeTruthy();
    expect(screen.getByPlaceholderText("you@example.com")).toBeTruthy();
  });

  it("submits the entered credentials", () => {
    renderWithProviders(<SignInScreen />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), { target: { value: "secret" } });
    fireEvent.click(screen.getByText("Sign in"));
    expect(signIn).toHaveBeenCalledWith("user@example.com", "secret");
  });

  it("renders the forgot password and sign up links", () => {
    renderWithProviders(<SignInScreen />);
    expect(screen.getByText("Forgot password?")).toBeTruthy();
    expect(screen.getByText("Sign up")).toBeTruthy();
  });

  it("navigates to forgot password when the link is pressed", () => {
    renderWithProviders(<SignInScreen />);
    fireEvent.click(screen.getByText("Forgot password?"));
    expect(vi.mocked(router.push)).toHaveBeenCalledWith("/forgot-password");
  });

  it("navigates to sign up when the link is pressed", () => {
    renderWithProviders(<SignInScreen />);
    fireEvent.click(screen.getByText("Sign up"));
    expect(vi.mocked(router.push)).toHaveBeenCalledWith("/sign-up");
  });
});
