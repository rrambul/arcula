"use client";

import { useAuthUser } from "@/lib/auth/use-auth-user";

/** The signed-in user's email, or null until the session is known (or when there is none). */
export function useAccountEmail(): string | null {
  return useAuthUser()?.email ?? null;
}
