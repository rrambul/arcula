import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { apiClient } from "@/lib/api-client";
import { createQueryWrapper, makeSession } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";
import { sessionsKey, useRevokeOtherSessions, useRevokeSession, useSessions } from "./use-sessions";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

describe("useSessions", () => {
  it("lists the signed-in devices", async () => {
    const sessions = [makeSession({ current: true })];
    vi.mocked(apiClient.get).mockResolvedValue(sessions);
    const { result } = renderHook(() => useSessions(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.data).toEqual(sessions));
    expect(apiClient.get).toHaveBeenCalledWith("/auth/sessions");
  });
});

describe("useRevokeSession", () => {
  it("signs a device out and refreshes the list", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() => useRevokeSession());
    result.current.mutate("session-2");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.delete).toHaveBeenCalledWith("/auth/sessions/session-2");
    expect(invalidatedKeys()).toEqual([sessionsKey]);
  });
});

describe("useRevokeOtherSessions", () => {
  it("signs every other device out in one request and refreshes the list", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() => useRevokeOtherSessions());
    result.current.mutate();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.delete).toHaveBeenCalledWith("/auth/sessions");
    expect(invalidatedKeys()).toEqual([sessionsKey]);
  });
});
