import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  jsonResponse,
  makeAuthSession,
  makeAuthUser,
  restoreWebLocks,
  stubWebLocks,
} from "@/test-utils";
import { clearSession, setSession } from "./session";
import { useAuthUser } from "./use-auth-user";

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

describe("useAuthUser", () => {
  it("asks once on a page load who is signed in, and shows the user", async () => {
    const user = makeAuthUser({ id: "u1", email: "a@b.co" });
    mockFetch.mockResolvedValue(jsonResponse(makeAuthSession({ user })));

    const first = renderHook(() => useAuthUser());
    const second = renderHook(() => useAuthUser());
    expect(first.result.current).toBeNull();

    await waitFor(() => expect(first.result.current).toEqual(user));
    expect(second.result.current).toEqual(user);
    // Both mounted before the answer: they share one refresh.
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("does not ask when the session is already known", () => {
    act(() => setSession(makeAuthSession({ user: makeAuthUser({ id: "known" }) })));

    const { result } = renderHook(() => useAuthUser());

    expect(result.current).toMatchObject({ id: "known" });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("stays null when nobody is signed in or the server cannot be reached", async () => {
    mockFetch.mockRejectedValue(new TypeError("offline"));

    const { result } = renderHook(() => useAuthUser());

    await waitFor(() => expect(mockFetch).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(result.current).toBeNull();
  });

  it("follows a sign-in and a sign-out after it mounted", () => {
    act(() => clearSession());
    const { result } = renderHook(() => useAuthUser());
    expect(result.current).toBeNull();

    act(() => setSession(makeAuthSession({ user: makeAuthUser({ id: "later" }) })));
    expect(result.current).toMatchObject({ id: "later" });

    act(() => clearSession());
    expect(result.current).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
