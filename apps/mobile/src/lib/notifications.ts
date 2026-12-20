import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import type { Reminder } from "./reminders";

const PREF_KEY = "arcula.notificationsEnabled";

// Show notifications even while the app is foregrounded.
Notifications.setNotificationHandler({
  // `shouldShowAlert` is deprecated: on iOS it meant banner + list, both set here.
  handleNotification: () =>
    Promise.resolve({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
});

export async function getNotificationsEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(PREF_KEY)) === "true";
}

export async function setNotificationsEnabled(value: boolean): Promise<void> {
  await AsyncStorage.setItem(PREF_KEY, value ? "true" : "false");
}

/** Requests notification permission, returning whether it is granted. */
export async function requestNotificationsAsync(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/**
 * Replaces all scheduled notifications with the given reminders. Past-dated
 * reminders (overdue bills, budget alerts) fire immediately.
 */
export async function syncReminders(reminders: Reminder[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = Date.now();
  for (const reminder of reminders) {
    const trigger: Notifications.DateTriggerInput | null =
      reminder.date.getTime() <= now
        ? null
        : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.date };
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: reminder.title, body: reminder.body },
      trigger,
    });
  }
}
