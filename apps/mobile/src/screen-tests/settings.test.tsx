import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Alert, Share } from "react-native";
import { renderWithProviders, useMutationStub } from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useProfile: vi.fn(() => ({ data: { displayName: "Test User", currency: "BRL" } })),
  useExportData: vi.fn(),
  useDeleteAccount: vi.fn(),
}));
vi.mock("@/lib/biometric", () => ({
  isBiometricAvailable: vi.fn(async () => false),
  getBiometricEnabled: vi.fn(async () => false),
  setBiometricEnabled: vi.fn(async () => undefined),
  authenticate: vi.fn(async () => true),
}));
vi.mock("@/lib/notifications", () => ({
  getNotificationsEnabled: vi.fn(async () => false),
  setNotificationsEnabled: vi.fn(async () => undefined),
  requestNotificationsAsync: vi.fn(async () => true),
}));

import { useDeleteAccount, useExportData, useProfile } from "@/api/use-finances";
import { authenticate, isBiometricAvailable, setBiometricEnabled } from "@/lib/biometric";
import { requestNotificationsAsync, setNotificationsEnabled } from "@/lib/notifications";
import SettingsScreen from "../app/settings";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useProfile).mockReturnValue({
    data: { displayName: "Test User", currency: "BRL" },
  } as never);
  vi.mocked(useExportData).mockReturnValue(useMutationStub() as never);
  vi.mocked(useDeleteAccount).mockReturnValue(useMutationStub() as never);
});

describe("SettingsScreen", () => {
  it("renders the account, appearance, notification and security sections", () => {
    renderWithProviders(<SettingsScreen />);
    expect(screen.getByText("Account")).toBeTruthy();
    expect(screen.getByText("test@example.com")).toBeTruthy();
    expect(screen.getByText("Appearance")).toBeTruthy();
    expect(screen.getByText("Notifications")).toBeTruthy();
    expect(screen.getByText("Security")).toBeTruthy();
    expect(screen.getByText("Sign out")).toBeTruthy();
  });

  it("offers the System/Light/Dark appearance options", () => {
    renderWithProviders(<SettingsScreen />);
    expect(screen.getByText("System")).toBeTruthy();
    expect(screen.getByText("Light")).toBeTruthy();
    expect(() => fireEvent.click(screen.getByText("Dark"))).not.toThrow();
  });

  it("shows the data & privacy and edit-profile actions", () => {
    renderWithProviders(<SettingsScreen />);
    expect(screen.getByText("Edit profile")).toBeTruthy();
    expect(screen.getByText("Send feedback")).toBeTruthy();
    expect(screen.getByText("Export my data")).toBeTruthy();
    expect(screen.getByText("Delete account")).toBeTruthy();
  });

  it("offers the English/Português language options", () => {
    renderWithProviders(<SettingsScreen />);
    expect(screen.getByText("Language")).toBeTruthy();
    expect(screen.getByText("English")).toBeTruthy();
    expect(() => fireEvent.click(screen.getByText("Português"))).not.toThrow();
  });

  it("renders the App section nav rows", () => {
    renderWithProviders(<SettingsScreen />);
    expect(screen.getByText("App")).toBeTruthy();
    expect(screen.getByText("Change password")).toBeTruthy();
    expect(screen.getByText("What's new")).toBeTruthy();
    expect(screen.getByText("Learn")).toBeTruthy();
    expect(screen.getByText("Notifications center")).toBeTruthy();
  });

  it("renders the feature tips toggle", () => {
    renderWithProviders(<SettingsScreen />);
    expect(screen.getByText("Feature tips")).toBeTruthy();
    expect(screen.getByText("Show first-run hints on new screens")).toBeTruthy();
  });

  it("translates the feature tips toggle when the language is Português", () => {
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Português"));
    expect(screen.getByText("Dicas de recursos")).toBeTruthy();
    expect(screen.getByText("Mostrar dicas iniciais em telas novas")).toBeTruthy();
    expect(screen.queryByText("Feature tips")).toBeNull();
  });

  it("falls back to the email when the profile has no display name", () => {
    vi.mocked(useProfile).mockReturnValue({
      data: { displayName: "   ", currency: "USD" },
    } as never);
    renderWithProviders(<SettingsScreen />);
    // Name field shows the email (appears twice: Name + Email rows).
    expect(screen.getAllByText("test@example.com").length).toBeGreaterThan(1);
    expect(screen.getByText("USD")).toBeTruthy();
  });

  it("shows a dash for the currency when there is no profile", () => {
    vi.mocked(useProfile).mockReturnValue({ data: undefined } as never);
    renderWithProviders(<SettingsScreen />);
    expect(screen.getByText("—")).toBeTruthy();
  });

  it("exports data and shares it on success", async () => {
    const share = vi.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    vi.mocked(useExportData).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => ({ transactions: [] })),
      isPending: false,
    } as never);
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Export my data"));
    await waitFor(() => expect(share).toHaveBeenCalled());
  });

  it("alerts when exporting fails", async () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    vi.mocked(useExportData).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("offline");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Export my data"));
    await waitFor(() => expect(alert).toHaveBeenCalledWith("Export failed", expect.any(String)));
  });

  it("opens the delete-account modal and confirms after typing DELETE", async () => {
    const deleteAccount = {
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => undefined),
      isPending: false,
    };
    vi.mocked(useDeleteAccount).mockReturnValue(deleteAccount as never);
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Delete account"));
    expect(screen.getByText("Delete my account")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("DELETE"), { target: { value: "DELETE" } });
    fireEvent.click(screen.getByText("Delete my account"));
    await waitFor(() => expect(deleteAccount.mutateAsync).toHaveBeenCalled());
  });

  it("alerts when account deletion fails", async () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    vi.mocked(useDeleteAccount).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("boom");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Delete account"));
    fireEvent.change(screen.getByPlaceholderText("DELETE"), { target: { value: "DELETE" } });
    fireEvent.click(screen.getByText("Delete my account"));
    await waitFor(() => expect(alert).toHaveBeenCalledWith("Delete failed", expect.any(String)));
  });

  it("closes the delete-account modal with Cancel", () => {
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Delete account"));
    expect(screen.getByText("Delete my account")).toBeTruthy();
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.queryByText("Delete my account")).toBeNull();
  });

  it("enables reminders once notification permission is granted", async () => {
    renderWithProviders(<SettingsScreen />);
    // Switch order: [0] Feature tips, [1] Reminders, [2] Biometric.
    fireEvent.click(screen.getAllByRole("switch")[1]!);
    await waitFor(() => expect(requestNotificationsAsync).toHaveBeenCalled());
    await waitFor(() => expect(setNotificationsEnabled).toHaveBeenCalledWith(true));
  });

  it("enables the biometric lock after a successful prompt", async () => {
    vi.mocked(isBiometricAvailable).mockResolvedValue(true);
    renderWithProviders(<SettingsScreen />);
    // Wait for the availability check to enable the switch.
    await waitFor(() => expect(screen.queryByText("Not available on this device")).toBeNull());
    fireEvent.click(screen.getAllByRole("switch")[2]!);
    await waitFor(() => expect(authenticate).toHaveBeenCalled());
    await waitFor(() => expect(setBiometricEnabled).toHaveBeenCalledWith(true));
  });

  it("does not enable the biometric lock when the prompt is rejected", async () => {
    vi.mocked(isBiometricAvailable).mockResolvedValue(true);
    vi.mocked(authenticate).mockResolvedValue(false);
    renderWithProviders(<SettingsScreen />);
    await waitFor(() => expect(screen.queryByText("Not available on this device")).toBeNull());
    fireEvent.click(screen.getAllByRole("switch")[2]!);
    await waitFor(() => expect(authenticate).toHaveBeenCalled());
    expect(setBiometricEnabled).not.toHaveBeenCalled();
  });
});
