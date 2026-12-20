"use client";

import { useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { clearLocalUserData } from "@/lib/clear-user-data";

/**
 * Wipes the signed-in user's cached data whenever Supabase reports a sign-out —
 * the logout buttons, but also an expired session or a sign-out from another
 * tab. Must sit inside QueryProvider.
 */
export function SessionCleanupProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const { data: sub } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") clearLocalUserData(queryClient);
    });
    return () => sub.subscription.unsubscribe();
  }, [queryClient]);

  return <>{children}</>;
}
