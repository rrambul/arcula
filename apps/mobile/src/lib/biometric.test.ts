import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-local-authentication", () => ({
  hasHardwareAsync: vi.fn(),
  isEnrolledAsync: vi.fn(),
  authenticateAsync: vi.fn(),
}));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}));

import * as LocalAuthentication from "expo-local-authentication";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  authenticate,
  getBiometricEnabled,
  isBiometricAvailable,
  setBiometricEnabled,
} from "./biometric";

const mockLA = vi.mocked(LocalAuthentication);
const mockStorage = vi.mocked(AsyncStorage);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("isBiometricAvailable", () => {
  it("is true only when hardware exists and a biometric is enrolled", async () => {
    mockLA.hasHardwareAsync.mockResolvedValue(true);
    mockLA.isEnrolledAsync.mockResolvedValue(true);
    expect(await isBiometricAvailable()).toBe(true);
  });

  it("is false when there is no hardware", async () => {
    mockLA.hasHardwareAsync.mockResolvedValue(false);
    mockLA.isEnrolledAsync.mockResolvedValue(true);
    expect(await isBiometricAvailable()).toBe(false);
  });

  it("is false when nothing is enrolled", async () => {
    mockLA.hasHardwareAsync.mockResolvedValue(true);
    mockLA.isEnrolledAsync.mockResolvedValue(false);
    expect(await isBiometricAvailable()).toBe(false);
  });
});

describe("authenticate", () => {
  it("returns true when the prompt succeeds", async () => {
    mockLA.authenticateAsync.mockResolvedValue({ success: true } as never);
    expect(await authenticate()).toBe(true);
  });

  it("returns false when the prompt is cancelled", async () => {
    mockLA.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" } as never);
    expect(await authenticate()).toBe(false);
  });
});

describe("biometric preference", () => {
  it("is enabled only when the stored value is exactly 'true'", async () => {
    mockStorage.getItem.mockResolvedValue("true");
    expect(await getBiometricEnabled()).toBe(true);

    mockStorage.getItem.mockResolvedValue("false");
    expect(await getBiometricEnabled()).toBe(false);

    mockStorage.getItem.mockResolvedValue(null);
    expect(await getBiometricEnabled()).toBe(false);
  });

  it("persists the flag as a string", async () => {
    await setBiometricEnabled(true);
    expect(mockStorage.setItem).toHaveBeenCalledWith("arcula.biometricEnabled", "true");

    await setBiometricEnabled(false);
    expect(mockStorage.setItem).toHaveBeenCalledWith("arcula.biometricEnabled", "false");
  });
});
