import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Alert } from "react-native";
import { renderWithProviders } from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: vi.fn(() => ({})),
}));

const { updatePassword } = vi.hoisted(() => ({
  updatePassword: vi.fn(async () => ({ error: null })),
}));
vi.mock("@/lib/auth", () => ({
  AuthProvider: ({ children }: { children?: unknown }) => children,
  useAuth: () => ({ session: { user: { id: "u1" } }, loading: false, updatePassword }),
}));

import { router } from "expo-router";
import ChangePasswordScreen from "../app/change-password";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ChangePasswordScreen", () => {
  it("renders the change-password form", () => {
    renderWithProviders(<ChangePasswordScreen />);
    expect(screen.getByText("Update password")).toBeTruthy();
    expect(screen.getByText("New password")).toBeTruthy();
    expect(screen.getByText("Confirm new password")).toBeTruthy();
  });

  it("shows an error when the passwords don't match", () => {
    renderWithProviders(<ChangePasswordScreen />);
    fireEvent.change(screen.getByPlaceholderText("At least 8 characters"), {
      target: { value: "supersecret" },
    });
    fireEvent.change(screen.getByPlaceholderText("Re-enter your new password"), {
      target: { value: "different1" },
    });
    fireEvent.click(screen.getByText("Update password"));
    expect(screen.getByText("Passwords don't match.")).toBeTruthy();
    expect(updatePassword).not.toHaveBeenCalled();
  });

  it("shows an error when the password is too short", () => {
    renderWithProviders(<ChangePasswordScreen />);
    fireEvent.change(screen.getByPlaceholderText("At least 8 characters"), {
      target: { value: "short" },
    });
    fireEvent.change(screen.getByPlaceholderText("Re-enter your new password"), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByText("Update password"));
    expect(screen.getByText("Password must be at least 8 characters.")).toBeTruthy();
    expect(updatePassword).not.toHaveBeenCalled();
  });

  it("calls updatePassword and navigates back on a valid submit", async () => {
    const alertSpy = vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    renderWithProviders(<ChangePasswordScreen />);
    fireEvent.change(screen.getByPlaceholderText("At least 8 characters"), {
      target: { value: "supersecret" },
    });
    fireEvent.change(screen.getByPlaceholderText("Re-enter your new password"), {
      target: { value: "supersecret" },
    });
    fireEvent.click(screen.getByText("Update password"));
    await waitFor(() => expect(updatePassword).toHaveBeenCalledWith("supersecret"));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(alertSpy).toHaveBeenCalled();
  });
});
