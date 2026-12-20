"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { AuthUser } from "@arcula/shared-types";
import { getUser, isSessionKnown, refreshSession, subscribe } from "./session";

/**
 * The signed-in user, or null until the session is known (or when nobody is
 * signed in). The first caller on a page load asks the API, through the
 * refresh cookie, who is signed in.
 */
export function useAuthUser(): AuthUser | null {
  const user = useSyncExternalStore(subscribe, getUser, () => null);

  useEffect(() => {
    if (!isSessionKnown()) {
      // A failed refresh leaves the user null; the next API call tries again.
      refreshSession().catch(() => undefined);
    }
  }, []);

  return user;
}
