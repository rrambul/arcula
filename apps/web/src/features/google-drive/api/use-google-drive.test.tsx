import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { GoogleDriveStatus } from "@arcula/shared-types";
import { apiClient } from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";
import {
  googleDriveKey,
  useConnectGoogleDrive,
  useDisconnectGoogleDrive,
  useGoogleDriveStatus,
  useStartGoogleDriveConnect,
  useSyncGoogleDrive,
  useUpdateGoogleDrive,
} from "./use-google-drive";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const status: GoogleDriveStatus = {
  available: true,
  connected: true,
  googleEmail: "sam@gmail.com",
  autoSync: true,
  status: "ACTIVE",
  lastSyncedAt: null,
  lastError: null,
  folderUrl: null,
  syncedMonths: 0,
};

beforeEach(() => vi.clearAllMocks());

describe("useGoogleDriveStatus", () => {
  it("reads the status", async () => {
    vi.mocked(apiClient.get).mockResolvedValue(status);
    const { result } = renderHook(() => useGoogleDriveStatus(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.data).toEqual(status));
    expect(apiClient.get).toHaveBeenCalledWith("/google-drive");
  });
});

describe("useStartGoogleDriveConnect", () => {
  it("fetches the consent URL", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ url: "https://accounts.google.com/x" });
    const { result } = renderMutationHook(() => useStartGoogleDriveConnect());
    result.current.mutate();
    await waitFor(() =>
      expect(result.current.data).toEqual({ url: "https://accounts.google.com/x" }),
    );
    expect(apiClient.get).toHaveBeenCalledWith("/google-drive/auth-url");
  });
});

describe("useConnectGoogleDrive", () => {
  it("sends the code with the locale, stores the status and keeps its own error message", async () => {
    vi.mocked(apiClient.post).mockResolvedValue(status);
    const { result, queryClient } = renderMutationHook(() => useConnectGoogleDrive());

    result.current.mutate({ code: "c", state: "s" });

    await waitFor(() => expect(queryClient.getQueryData(googleDriveKey)).toEqual(status));
    expect(apiClient.post).toHaveBeenCalledWith("/google-drive/connect?locale=en", {
      code: "c",
      state: "s",
    });
    expect(queryClient.getMutationCache().getAll()[0]?.meta?.suppressErrorToast).toBe(true);
  });
});

describe("useUpdateGoogleDrive", () => {
  it("patches automatic sync and stores the new status", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ ...status, autoSync: false });
    const { result, queryClient } = renderMutationHook(() => useUpdateGoogleDrive());

    result.current.mutate({ autoSync: false });

    await waitFor(() =>
      expect(queryClient.getQueryData<GoogleDriveStatus>(googleDriveKey)?.autoSync).toBe(false),
    );
    expect(apiClient.patch).toHaveBeenCalledWith("/google-drive", { autoSync: false });
  });
});

describe("useDisconnectGoogleDrive", () => {
  it("deletes the connection and refreshes the status", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() => useDisconnectGoogleDrive());

    result.current.mutate();

    await waitFor(() => expect(invalidatedKeys()).toEqual([googleDriveKey]));
    expect(apiClient.delete).toHaveBeenCalledWith("/google-drive");
  });
});

describe("useSyncGoogleDrive", () => {
  it("refreshes the status after a sync, and after a failed one too", async () => {
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ synced: 1, remaining: 0 })
      .mockRejectedValueOnce(new Error("502"));
    const { result, invalidatedKeys } = renderMutationHook(() => useSyncGoogleDrive());

    result.current.mutate();
    await waitFor(() => expect(invalidatedKeys()).toHaveLength(1));
    expect(apiClient.post).toHaveBeenCalledWith("/google-drive/sync", {});

    result.current.mutate();
    await waitFor(() => expect(invalidatedKeys()).toEqual([googleDriveKey, googleDriveKey]));
  });
});
