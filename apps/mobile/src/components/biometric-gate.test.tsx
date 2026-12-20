import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { AppState, Text } from "react-native";
import { renderWithProviders } from "../test-utils";

vi.mock("@/lib/biometric", () => ({
  isBiometricAvailable: vi.fn(),
  getBiometricEnabled: vi.fn(),
  authenticate: vi.fn(),
}));
import { authenticate, getBiometricEnabled, isBiometricAvailable } from "@/lib/biometric";
import { BiometricGate } from "./biometric-gate";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("BiometricGate", () => {
  it("renders children when the lock is disabled", async () => {
    vi.mocked(isBiometricAvailable).mockResolvedValue(false);
    vi.mocked(getBiometricEnabled).mockResolvedValue(false);
    renderWithProviders(
      <BiometricGate>
        <Text>secret</Text>
      </BiometricGate>,
    );
    await waitFor(() => expect(screen.getByText("secret")).toBeTruthy());
  });

  it("locks when enabled and reveals children after a successful unlock", async () => {
    vi.mocked(isBiometricAvailable).mockResolvedValue(true);
    vi.mocked(getBiometricEnabled).mockResolvedValue(true);
    vi.mocked(authenticate).mockResolvedValue(false); // initial auto-prompt fails → stays locked
    renderWithProviders(
      <BiometricGate>
        <Text>secret</Text>
      </BiometricGate>,
    );
    await waitFor(() => expect(screen.getByText("Arcula is locked")).toBeTruthy());
    expect(screen.queryByText("secret")).toBeNull();

    vi.mocked(authenticate).mockResolvedValue(true);
    fireEvent.click(screen.getByText("Unlock"));
    await waitFor(() => expect(screen.getByText("secret")).toBeTruthy());
  });

  it("re-locks when backgrounded and re-prompts on return to the foreground", async () => {
    let handler: ((state: string) => void) | undefined;
    vi.spyOn(AppState, "addEventListener").mockImplementation(((_event: string, cb: never) => {
      handler = cb;
      return { remove: vi.fn() };
    }) as never);
    vi.mocked(isBiometricAvailable).mockResolvedValue(true);
    vi.mocked(getBiometricEnabled).mockResolvedValue(true);
    vi.mocked(authenticate).mockResolvedValue(true); // auto-prompt unlocks
    renderWithProviders(
      <BiometricGate>
        <Text>secret</Text>
      </BiometricGate>,
    );
    await waitFor(() => expect(screen.getByText("secret")).toBeTruthy());

    // Going to the background re-locks the gate.
    await act(async () => {
      handler?.("background");
    });
    expect(screen.getByText("Arcula is locked")).toBeTruthy();

    // Returning to the foreground re-prompts and unlocks again.
    await act(async () => {
      handler?.("active");
      await Promise.resolve();
    });
    await waitFor(() => expect(screen.getByText("secret")).toBeTruthy());
  });

  it("re-locks on the inactive state too", async () => {
    let handler: ((state: string) => void) | undefined;
    vi.spyOn(AppState, "addEventListener").mockImplementation(((_event: string, cb: never) => {
      handler = cb;
      return { remove: vi.fn() };
    }) as never);
    vi.mocked(isBiometricAvailable).mockResolvedValue(true);
    vi.mocked(getBiometricEnabled).mockResolvedValue(true);
    vi.mocked(authenticate).mockResolvedValue(true);
    renderWithProviders(
      <BiometricGate>
        <Text>secret</Text>
      </BiometricGate>,
    );
    await waitFor(() => expect(screen.getByText("secret")).toBeTruthy());

    await act(async () => {
      handler?.("inactive");
    });
    expect(screen.getByText("Arcula is locked")).toBeTruthy();
  });

  it("ignores app-state changes while the lock is disabled", async () => {
    let handler: ((state: string) => void) | undefined;
    vi.spyOn(AppState, "addEventListener").mockImplementation(((_event: string, cb: never) => {
      handler = cb;
      return { remove: vi.fn() };
    }) as never);
    vi.mocked(isBiometricAvailable).mockResolvedValue(false);
    vi.mocked(getBiometricEnabled).mockResolvedValue(false);
    renderWithProviders(
      <BiometricGate>
        <Text>secret</Text>
      </BiometricGate>,
    );
    await waitFor(() => expect(screen.getByText("secret")).toBeTruthy());

    // Lock disabled → the handler returns early and children stay visible.
    await act(async () => {
      handler?.("background");
    });
    expect(screen.getByText("secret")).toBeTruthy();
  });
});
