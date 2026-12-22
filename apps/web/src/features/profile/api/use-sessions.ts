import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { SessionInfo } from "@arcula/shared-types";

export const sessionsKey = ["auth-sessions"] as const;

/** The devices signed in to this account, this one included. */
export function useSessions() {
  return useQuery({
    queryKey: sessionsKey,
    queryFn: () => apiClient.get<SessionInfo[]>("/auth/sessions"),
  });
}

/** Signs another device out: its refresh token stops working. */
export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/auth/sessions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionsKey }),
  });
}

/** Signs out every device but this one, in one request. */
export function useRevokeOtherSessions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.delete("/auth/sessions"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionsKey }),
  });
}
