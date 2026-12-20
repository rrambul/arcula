import { describe, it, expect, vi, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { clearSession, setSession } from "@/lib/auth/session";
import { makeAuthSession, makeAuthUser } from "@/test-utils";
import { useAccountEmail } from "./use-account-email";

afterEach(() => vi.unstubAllGlobals());

describe("useAccountEmail", () => {
  it("is the signed-in user's email, and null once they sign out", () => {
    act(() => setSession(makeAuthSession({ user: makeAuthUser({ email: "sam@example.com" }) })));
    const { result } = renderHook(() => useAccountEmail());
    expect(result.current).toBe("sam@example.com");

    act(() => clearSession());
    expect(result.current).toBeNull();
  });

  it("is null while nobody is known to be signed in", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 401 })),
    );
    const { result } = renderHook(() => useAccountEmail());
    expect(result.current).toBeNull();
  });
});
