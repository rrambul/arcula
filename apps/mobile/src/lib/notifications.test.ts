import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-notifications", () => ({
  setNotificationHandler: vi.fn(),
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  cancelAllScheduledNotificationsAsync: vi.fn(),
  scheduleNotificationAsync: vi.fn(),
  SchedulableTriggerInputTypes: { DATE: "date" },
}));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}));

import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getNotificationsEnabled,
  requestNotificationsAsync,
  setNotificationsEnabled,
  syncReminders,
} from "./notifications";

const mockNotif = vi.mocked(Notifications);
const mockStorage = vi.mocked(AsyncStorage);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("notification preference", () => {
  it("persists and reads the enabled flag", async () => {
    await setNotificationsEnabled(true);
    expect(mockStorage.setItem).toHaveBeenCalledWith("arcula.notificationsEnabled", "true");

    mockStorage.getItem.mockResolvedValue("true");
    expect(await getNotificationsEnabled()).toBe(true);
    mockStorage.getItem.mockResolvedValue(null);
    expect(await getNotificationsEnabled()).toBe(false);
  });
});

describe("requestNotificationsAsync", () => {
  it("returns true without re-requesting when already granted", async () => {
    mockNotif.getPermissionsAsync.mockResolvedValue({ granted: true } as never);
    expect(await requestNotificationsAsync()).toBe(true);
    expect(mockNotif.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it("requests permission when not yet granted", async () => {
    mockNotif.getPermissionsAsync.mockResolvedValue({ granted: false } as never);
    mockNotif.requestPermissionsAsync.mockResolvedValue({ granted: true } as never);
    expect(await requestNotificationsAsync()).toBe(true);
  });
});

describe("syncReminders", () => {
  it("clears existing notifications and schedules each reminder", async () => {
    mockNotif.cancelAllScheduledNotificationsAsync.mockResolvedValue(undefined);
    mockNotif.scheduleNotificationAsync.mockResolvedValue("id");
    const now = Date.now();

    await syncReminders([
      { id: "bill-1", title: "Overdue", body: "x", date: new Date(now - 1000) },
      { id: "bill-2", title: "Soon", body: "y", date: new Date(now + 86400000) },
    ]);

    expect(mockNotif.cancelAllScheduledNotificationsAsync).toHaveBeenCalledOnce();
    expect(mockNotif.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    // Past-dated reminders fire immediately (trigger null).
    expect(mockNotif.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ identifier: "bill-1", trigger: null }),
    );
  });
});
