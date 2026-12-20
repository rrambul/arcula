import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../test-utils";

const { updatePassword, auth } = vi.hoisted(() => {
  // Typed up front: tests below sign the user out and set a recovery error.
  const auth: {
    session: { user: { email: string } } | null;
    recovering: boolean;
    recoveryError: string | null;
  } = { session: { user: { email: "test@example.com" } }, recovering: false, recoveryError: null };
  return { updatePassword: vi.fn(() => Promise.resolve({ error: null })), auth };
});
vi.mock("@/lib/auth", () => ({
  AuthProvider: ({ children }: { children?: unknown }) => children,
  useAuth: () => ({ ...auth, updatePassword }),
}));

import { router } from "expo-router";
import UpdatePasswordScreen from "../app/update-password";

beforeEach(() => {
  vi.clearAllMocks();
  auth.session = { user: { email: "test@example.com" } };
  auth.recovering = false;
  auth.recoveryError = null;
});

describe("UpdatePasswordScreen", () => {
  it("renders the new-password form", () => {
    renderWithProviders(<UpdatePasswordScreen />);
    expect(screen.getByText("Arcula")).toBeTruthy();
    expect(screen.getByText("Confirm password")).toBeTruthy();
    expect(screen.getByText("Update password")).toBeTruthy();
  });

  it("shows a mismatch error and does not submit when passwords differ", () => {
    renderWithProviders(<UpdatePasswordScreen />);
    const inputs = screen.getAllByPlaceholderText("••••••••");
    fireEvent.change(inputs[0]!, { target: { value: "longpassword" } });
    fireEvent.change(inputs[1]!, { target: { value: "different1" } });
    fireEvent.click(screen.getByText("Update password"));
    expect(screen.getByText("Passwords don't match.")).toBeTruthy();
    expect(updatePassword).not.toHaveBeenCalled();
  });

  it("shows a too-short error when the password is under 8 characters", () => {
    renderWithProviders(<UpdatePasswordScreen />);
    const inputs = screen.getAllByPlaceholderText("••••••••");
    fireEvent.change(inputs[0]!, { target: { value: "short" } });
    fireEvent.change(inputs[1]!, { target: { value: "short" } });
    fireEvent.click(screen.getByText("Update password"));
    expect(screen.getByText("Password must be at least 8 characters.")).toBeTruthy();
    expect(updatePassword).not.toHaveBeenCalled();
  });

  it("shows a checking state while the recovery link is being exchanged", () => {
    auth.recovering = true;
    auth.session = null;
    renderWithProviders(<UpdatePasswordScreen />);
    expect(screen.getByText("Checking your reset link…")).toBeTruthy();
    expect(screen.queryByText("Update password")).toBeNull();
  });

  it("shows the link error with a way to request a new one", () => {
    auth.recoveryError = "Email link is invalid or has expired";
    auth.session = null;
    renderWithProviders(<UpdatePasswordScreen />);
    expect(screen.getByText("This reset link is invalid or has expired.")).toBeTruthy();
    expect(screen.getByText("Email link is invalid or has expired")).toBeTruthy();
    expect(screen.queryByText("Update password")).toBeNull();
    fireEvent.click(screen.getByText("Request a new link"));
    expect(router.replace).toHaveBeenCalledWith("/forgot-password");
  });

  it("treats a missing session as a bad link even without an explicit error", () => {
    auth.session = null;
    renderWithProviders(<UpdatePasswordScreen />);
    expect(screen.getByText("This reset link is invalid or has expired.")).toBeTruthy();
    expect(screen.queryByText("Update password")).toBeNull();
  });

  it("calls updatePassword when the password is valid and matching", async () => {
    renderWithProviders(<UpdatePasswordScreen />);
    const inputs = screen.getAllByPlaceholderText("••••••••");
    fireEvent.change(inputs[0]!, { target: { value: "longpassword" } });
    fireEvent.change(inputs[1]!, { target: { value: "longpassword" } });
    fireEvent.click(screen.getByText("Update password"));
    expect(updatePassword).toHaveBeenCalledWith("longpassword");
    await screen.findByText("Password updated.");
    expect(screen.getByText("Go to dashboard")).toBeTruthy();
  });
});
