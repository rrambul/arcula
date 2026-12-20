import { Platform } from "react-native";
import * as QuickActions from "expo-quick-actions";

export const QUICK_ADD_ID = "add-transaction";

/**
 * Registers the home-screen "Add transaction" quick action (long-press the app
 * icon). Selecting it deep-links into the new-transaction modal via `params.href`,
 * which `useQuickActionRouting` (in the (app) layout) navigates to.
 */
export async function registerQuickActions(): Promise<void> {
  await QuickActions.setItems([
    {
      id: QUICK_ADD_ID,
      title: "Add transaction",
      subtitle: "Log an expense or income",
      icon: Platform.OS === "ios" ? "add" : undefined,
      params: { href: "/new-transaction" },
    },
  ]);
}
