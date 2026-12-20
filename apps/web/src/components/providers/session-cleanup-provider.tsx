"use client";

import { useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getUser, subscribe } from "@/lib/auth/session";
import { clearLocalUserData } from "@/lib/clear-user-data";

/**
 * Wipes the signed-in user's cached data whenever the session ends: the logout
 * buttons, but also an expired session or a sign-out in another tab. Must sit
 * inside QueryProvider.
 */
export function SessionCleanupProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    let signedIn = getUser() !== null;
    return subscribe(() => {
      const now = getUser() !== null;
      if (signedIn && !now) clearLocalUserData(queryClient);
      signedIn = now;
    });
  }, [queryClient]);

  return <>{children}</>;
}
