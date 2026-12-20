import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Profile } from "@arcula/shared-types";
import { useProfile, useUpdateProfile, useDeleteAccount, useExportData } from "./use-profile";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockProfile: Profile = {
  id: "user-1",
  displayName: "John",
  currency: "BRL",
  onboardedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("useProfile", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fetches profile successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockProfile);

    const { result } = renderHook(() => useProfile(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockProfile);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/profile");
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(
      new Error("Failed to fetch profile"),
    );

    const { result } = renderHook(() => useProfile(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("Failed to fetch profile");
  });
});

describe("useUpdateProfile", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates profile successfully", async () => {
    const updated = { ...mockProfile, displayName: "Jane" };
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(updated);

    const { result } = renderHook(() => useUpdateProfile(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({ displayName: "Jane" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/profile", {
      displayName: "Jane",
    });
  });
});

describe("useDeleteAccount", () => {
  beforeEach(() => vi.clearAllMocks());

  it("deletes account successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteAccount(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/profile");
  });
});

describe("useExportData", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exports data successfully", async () => {
    const exportData = { exportedAt: "2026-01-01", profile: {}, categories: [] };
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(exportData);

    const { result } = renderHook(() => useExportData(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/profile/export");
  });
});

describe("error toasts", () => {
  beforeEach(() => vi.clearAllMocks());

  // The settings page shows its own specific message for these two, so the
  // global handler must stay quiet or the user sees two toasts for one failure.
  it.each<[string, () => { mutate: () => void }]>([
    ["useDeleteAccount", () => useDeleteAccount()],
    ["useExportData", () => useExportData()],
  ])("%s opts out of the global error toast", (_name, hook) => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue({});
    const { result, queryClient } = renderMutationHook(hook);
    result.current.mutate();
    expect(queryClient.getMutationCache().getAll()[0]?.meta?.suppressErrorToast).toBe(true);
  });
});
