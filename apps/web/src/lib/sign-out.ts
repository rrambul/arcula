import type { QueryClient } from "@tanstack/react-query";
import { signOut } from "@/lib/auth/auth-api";
import { clearLocalUserData } from "@/lib/clear-user-data";

/**
 * Signs out, drops everything cached for the user and goes to the login page.
 * The hard navigation drops the in-memory QueryClient along with the page.
 */
export async function signOutAndLeave(queryClient: QueryClient): Promise<void> {
  // Leave even when the server could not be reached: this browser forgets the session either way.
  await signOut().catch(() => undefined);
  clearLocalUserData(queryClient);
  window.location.assign("/login");
}
