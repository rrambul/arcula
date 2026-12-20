import type { QueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { clearLocalUserData } from "@/lib/clear-user-data";

/**
 * Signs out, drops everything cached for the user and goes to the login page.
 * The hard navigation drops the in-memory QueryClient along with the page.
 */
export async function signOutAndLeave(queryClient: QueryClient): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
  clearLocalUserData(queryClient);
  window.location.assign("/login");
}
