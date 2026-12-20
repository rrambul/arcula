import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { apiClient } from "@/lib/api-client";
import type { GoogleDriveStatus, GoogleDriveSyncResult } from "@arcula/shared-types";
import type { ConnectGoogleDriveInput, UpdateGoogleDriveInput } from "@arcula/shared-validators";

export const googleDriveKey = ["google-drive"] as const;

export function useGoogleDriveStatus() {
  return useQuery({
    queryKey: googleDriveKey,
    queryFn: () => apiClient.get<GoogleDriveStatus>("/google-drive"),
  });
}

/** Fetches Google's consent URL; the caller sends the browser there. */
export function useStartGoogleDriveConnect() {
  return useMutation({
    mutationFn: () => apiClient.get<{ url: string }>("/google-drive/auth-url"),
  });
}

/** Sends the code Google returned. The locale sets the language of the sheet headers. */
export function useConnectGoogleDrive() {
  const locale = useLocale();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectGoogleDriveInput) =>
      apiClient.post<GoogleDriveStatus>(
        `/google-drive/connect?locale=${encodeURIComponent(locale)}`,
        input,
      ),
    // The callback page shows its own "could not connect" message.
    meta: { suppressErrorToast: true },
    onSuccess: (status) => queryClient.setQueryData(googleDriveKey, status),
  });
}

export function useUpdateGoogleDrive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateGoogleDriveInput) =>
      apiClient.patch<GoogleDriveStatus>("/google-drive", input),
    onSuccess: (status) => queryClient.setQueryData(googleDriveKey, status),
  });
}

export function useDisconnectGoogleDrive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.delete("/google-drive"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: googleDriveKey }),
  });
}

export function useSyncGoogleDrive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post<GoogleDriveSyncResult>("/google-drive/sync", {}),
    // A failed sync changes the status too: it records the error, or marks the
    // access revoked.
    onSettled: () => queryClient.invalidateQueries({ queryKey: googleDriveKey }),
  });
}
