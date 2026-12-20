import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { clearSession, setSession } from "@/lib/auth/session";
import {
  jsonResponse,
  makeAuthSession,
  makeAuthUser,
  restoreWebLocks,
  stubWebLocks,
} from "@/test-utils";
import { useCurrentUserId } from "./use-current-user-id";

const mockFetch = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  stubWebLocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  mockFetch.mockReset();
  restoreWebLocks();
});

describe("useCurrentUserId", () => {
  it("is undefined until the session is known, then exposes the user id", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse(makeAuthSession({ user: makeAuthUser({ id: "user-1" }) })),
    );
    const { result } = renderHook(() => useCurrentUserId());
    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current).toBe("user-1"));
    expect(mockFetch).toHaveBeenCalledWith("/api/auth/refresh", expect.anything());
  });

  it("stays undefined when nobody is signed in", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));
    const { result } = renderHook(() => useCurrentUserId());
    await waitFor(() => expect(mockFetch).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(result.current).toBeUndefined();
  });

  it("stays undefined when the server cannot be reached", async () => {
    mockFetch.mockRejectedValue(new TypeError("offline"));
    const { result } = renderHook(() => useCurrentUserId());
    await waitFor(() => expect(mockFetch).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(result.current).toBeUndefined();
  });

  it("does not ask the server again once the session is known, and follows sign-out", () => {
    act(() => setSession(makeAuthSession({ user: makeAuthUser({ id: "user-2" }) })));
    const { result } = renderHook(() => useCurrentUserId());
    expect(result.current).toBe("user-2");
    expect(mockFetch).not.toHaveBeenCalled();

    act(() => clearSession());
    expect(result.current).toBeUndefined();
  });
});
