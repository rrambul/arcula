import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Share } from "react-native";
import { renderWithProviders } from "../test-utils";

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

import { useDeleteAccount, useExportData } from "@/api/use-finances";
import SettingsScreen from "../app/settings";

const exportMut = {
  mutate: vi.fn(),
  mutateAsync: vi.fn(async () => ({ ok: true })),
  isPending: false,
};
const deleteMut = { mutate: vi.fn(), mutateAsync: vi.fn(async () => undefined), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useExportData).mockReturnValue(exportMut as never);
  vi.mocked(useDeleteAccount).mockReturnValue(deleteMut as never);
});

describe("SettingsScreen actions", () => {
  it("exports the account data and shares it", async () => {
    const share = vi.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Export my data"));
    await waitFor(() => expect(exportMut.mutateAsync).toHaveBeenCalled());
    await waitFor(() => expect(share).toHaveBeenCalled());
  });

  it("opens a typed-confirmation modal from the delete row", () => {
    renderWithProviders(<SettingsScreen />);
    expect(screen.queryByPlaceholderText("DELETE")).toBeNull();
    fireEvent.click(screen.getByText("Delete account"));
    expect(screen.getByPlaceholderText("DELETE")).toBeTruthy();
    expect(screen.getByText("Cancel")).toBeTruthy();
  });

  it("keeps the destructive action gated until DELETE is typed", async () => {
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Delete account"));

    // Without the typed confirmation, pressing the destructive button does nothing.
    fireEvent.click(screen.getByText("Delete my account"));
    expect(deleteMut.mutateAsync).not.toHaveBeenCalled();

    // Wrong word still keeps it gated.
    fireEvent.change(screen.getByPlaceholderText("DELETE"), { target: { value: "delete" } });
    fireEvent.click(screen.getByText("Delete my account"));
    expect(deleteMut.mutateAsync).not.toHaveBeenCalled();

    // Exact match unlocks the destructive flow.
    fireEvent.change(screen.getByPlaceholderText("DELETE"), { target: { value: "DELETE" } });
    fireEvent.click(screen.getByText("Delete my account"));
    await waitFor(() => expect(deleteMut.mutateAsync).toHaveBeenCalled());
  });

  it("cancels the delete confirmation without deleting", () => {
    renderWithProviders(<SettingsScreen />);
    fireEvent.click(screen.getByText("Delete account"));
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.queryByPlaceholderText("DELETE")).toBeNull();
    expect(deleteMut.mutateAsync).not.toHaveBeenCalled();
  });
});
