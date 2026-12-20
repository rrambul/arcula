import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { SignupMode, UserRole } from "@arcula/shared-types";
import { apiClient } from "@/lib/api-client";
import { createQueryWrapper, makeInvite, makeManagedUser } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";
import {
  adminInvitesKey,
  adminSettingsKey,
  adminUsersKey,
  useCreateInvite,
  useCreateResetLink,
  useDeleteInvite,
  useDeleteManagedUser,
  useInstanceSettings,
  useInvites,
  useManagedUsers,
  useUpdateInstanceSettings,
  useUpdateManagedUser,
} from "./use-admin";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

describe("admin queries", () => {
  it("lists the users", async () => {
    const users = [makeManagedUser()];
    vi.mocked(apiClient.get).mockResolvedValue(users);
    const { result } = renderHook(() => useManagedUsers(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.data).toEqual(users));
    expect(apiClient.get).toHaveBeenCalledWith("/admin/users");
  });

  it("lists the pending invites", async () => {
    const invites = [makeInvite()];
    vi.mocked(apiClient.get).mockResolvedValue(invites);
    const { result } = renderHook(() => useInvites(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.data).toEqual(invites));
    expect(apiClient.get).toHaveBeenCalledWith("/admin/invites");
  });

  it("reads the instance settings", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ signupMode: SignupMode.INVITE_ONLY });
    const { result } = renderHook(() => useInstanceSettings(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.data).toEqual({ signupMode: "INVITE_ONLY" }));
    expect(apiClient.get).toHaveBeenCalledWith("/admin/settings");
  });
});

describe("user mutations", () => {
  it("patches a user and refreshes the list", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue(makeManagedUser({ role: UserRole.ADMIN }));
    const { result, invalidatedKeys } = renderMutationHook(() => useUpdateManagedUser());
    result.current.mutate({ id: "user-2", data: { role: UserRole.ADMIN } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.patch).toHaveBeenCalledWith("/admin/users/user-2", { role: "ADMIN" });
    expect(invalidatedKeys()).toEqual([adminUsersKey]);
  });

  it("deletes a user and refreshes the list", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteManagedUser());
    result.current.mutate("user-2");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.delete).toHaveBeenCalledWith("/admin/users/user-2");
    expect(invalidatedKeys()).toEqual([adminUsersKey]);
  });

  it("makes a reset link without touching the cache", async () => {
    const link = { url: "https://app.test/reset?token=t", expiresAt: "2026-12-21T12:00:00.000Z" };
    vi.mocked(apiClient.post).mockResolvedValue(link);
    const { result, invalidatedKeys } = renderMutationHook(() => useCreateResetLink());
    result.current.mutate("user-2");
    await waitFor(() => expect(result.current.data).toEqual(link));
    expect(apiClient.post).toHaveBeenCalledWith("/admin/users/user-2/reset-link", {});
    expect(invalidatedKeys()).toEqual([]);
  });
});

describe("invite mutations", () => {
  it("creates an invite, keeps its link in the answer and refreshes the list", async () => {
    const created = { ...makeInvite(), url: "https://app.test/signup?invite=x" };
    vi.mocked(apiClient.post).mockResolvedValue(created);
    const { result, invalidatedKeys } = renderMutationHook(() => useCreateInvite());
    result.current.mutate({ role: UserRole.MEMBER });
    await waitFor(() => expect(result.current.data).toEqual(created));
    expect(apiClient.post).toHaveBeenCalledWith("/admin/invites", { role: "MEMBER" });
    expect(invalidatedKeys()).toEqual([adminInvitesKey]);
  });

  it("deletes an invite and refreshes the list", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteInvite());
    result.current.mutate("invite-1");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.delete).toHaveBeenCalledWith("/admin/invites/invite-1");
    expect(invalidatedKeys()).toEqual([adminInvitesKey]);
  });
});

describe("useUpdateInstanceSettings", () => {
  it("stores the new settings and refreshes what the sign-in pages read", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ signupMode: SignupMode.OPEN });
    const { result, queryClient, invalidatedKeys } = renderMutationHook(() =>
      useUpdateInstanceSettings(),
    );
    result.current.mutate({ signupMode: SignupMode.OPEN });
    await waitFor(() =>
      expect(queryClient.getQueryData(adminSettingsKey)).toEqual({ signupMode: "OPEN" }),
    );
    expect(apiClient.patch).toHaveBeenCalledWith("/admin/settings", { signupMode: "OPEN" });
    expect(invalidatedKeys()).toEqual([["auth-status"]]);
  });
});
