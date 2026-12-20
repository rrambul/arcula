import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type {
  CreatedInvite,
  InstanceSettingsInfo,
  InviteInfo,
  ManagedUser,
  ResetLink,
} from "@arcula/shared-types";
import type {
  CreateInviteInput,
  UpdateInstanceSettingsInput,
  UpdateManagedUserInput,
} from "@arcula/shared-validators";

export const adminUsersKey = ["admin-users"] as const;
export const adminInvitesKey = ["admin-invites"] as const;
export const adminSettingsKey = ["admin-settings"] as const;
/** The sign-in pages read `signupOpen` from here; the sign-up mode changes it. */
const authStatusKey = ["auth-status"] as const;

export function useManagedUsers() {
  return useQuery({
    queryKey: adminUsersKey,
    queryFn: () => apiClient.get<ManagedUser[]>("/admin/users"),
  });
}

/** Changes another user's role, or disables / enables their account. */
export function useUpdateManagedUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateManagedUserInput }) =>
      apiClient.patch<ManagedUser>(`/admin/users/${id}`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminUsersKey }),
  });
}

/** Deletes another user's account and every row of their data. */
export function useDeleteManagedUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/admin/users/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminUsersKey }),
  });
}

/** Makes a one-time password reset link for a user; nothing cached changes. */
export function useCreateResetLink() {
  return useMutation({
    mutationFn: (id: string) => apiClient.post<ResetLink>(`/admin/users/${id}/reset-link`, {}),
  });
}

export function useInvites() {
  return useQuery({
    queryKey: adminInvitesKey,
    queryFn: () => apiClient.get<InviteInfo[]>("/admin/invites"),
  });
}

/** Makes an invite. Its link is in this answer only: the list never shows it again. */
export function useCreateInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInviteInput) =>
      apiClient.post<CreatedInvite>("/admin/invites", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminInvitesKey }),
  });
}

export function useDeleteInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/admin/invites/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminInvitesKey }),
  });
}

export function useInstanceSettings() {
  return useQuery({
    queryKey: adminSettingsKey,
    queryFn: () => apiClient.get<InstanceSettingsInfo>("/admin/settings"),
  });
}

export function useUpdateInstanceSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateInstanceSettingsInput) =>
      apiClient.patch<InstanceSettingsInfo>("/admin/settings", input),
    onSuccess: (settings) => {
      queryClient.setQueryData(adminSettingsKey, settings);
      return queryClient.invalidateQueries({ queryKey: authStatusKey });
    },
  });
}
