"use client";

import { useAuthUser } from "@/lib/auth/use-auth-user";

/**
 * The signed-in user's id. `undefined` until the session is known (or when
 * nobody is signed in), so callers that scope storage by user can simply skip
 * reading and writing in the meantime.
 */
export function useCurrentUserId(): string | undefined {
  return useAuthUser()?.id ?? undefined;
}
