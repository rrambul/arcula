import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { Profile } from "@arcula/shared-types";
import type { UpdateProfileInput } from "@arcula/shared-validators";

const PROFILE_KEY = ["profile"];

export function useProfile() {
  return useQuery({
    queryKey: PROFILE_KEY,
    queryFn: () => apiClient.get<Profile>("/profile"),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateProfileInput) => apiClient.patch<Profile>("/profile", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROFILE_KEY }),
  });
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: () => apiClient.delete("/profile"),
    // The settings page shows its own "failed to delete account" message.
    meta: { suppressErrorToast: true },
  });
}

export function useExportData() {
  return useMutation({
    mutationFn: () => apiClient.get<Record<string, unknown>>("/profile/export"),
    // The settings page shows its own "failed to export data" message.
    meta: { suppressErrorToast: true },
  });
}
