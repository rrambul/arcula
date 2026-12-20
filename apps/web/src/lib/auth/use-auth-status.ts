"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchAuthStatus } from "./auth-api";

/** What the sign-in pages need to know about the install: open sign-up, email on or off. */
export function useAuthStatus() {
  return useQuery({ queryKey: ["auth-status"], queryFn: fetchAuthStatus, staleTime: 60_000 });
}
