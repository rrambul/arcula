import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { createClient } from "@/lib/supabase/client";
import { useCurrentUserId } from "./use-current-user-id";

const mockCreateClient = vi.mocked(createClient);

function stubSession(result: Promise<unknown>) {
  mockCreateClient.mockReturnValue({ auth: { getSession: vi.fn(() => result) } } as any);
}

beforeEach(() => vi.clearAllMocks());

describe("useCurrentUserId", () => {
  it("is undefined until the session resolves, then exposes the user id", async () => {
    stubSession(Promise.resolve({ data: { session: { user: { id: "user-1" } } } }));
    const { result } = renderHook(() => useCurrentUserId());
    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current).toBe("user-1"));
  });

  it("stays undefined when nobody is signed in", async () => {
    stubSession(Promise.resolve({ data: { session: null } }));
    const { result } = renderHook(() => useCurrentUserId());
    await waitFor(() => expect(mockCreateClient).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(result.current).toBeUndefined();
  });

  it("stays undefined when reading the session fails", async () => {
    stubSession(Promise.reject(new Error("offline")));
    const { result } = renderHook(() => useCurrentUserId());
    await new Promise((r) => setTimeout(r, 0));
    expect(result.current).toBeUndefined();
  });
});
