import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const { authMock } = vi.hoisted(() => ({
  authMock: {
    getSession: vi.fn(async () => ({ data: { session: null } })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signInWithPassword: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => ({})),
  },
}));

vi.mock("./supabase", () => ({ supabase: { auth: authMock } }));
// The global setup mocks @/lib/auth for screen tests; here we exercise the real one.
vi.unmock("@/lib/auth");
import { AuthProvider, useAuth } from "./auth";

beforeEach(() => {
  vi.clearAllMocks();
  authMock.getSession.mockResolvedValue({ data: { session: null } });
});

describe("AuthProvider / useAuth", () => {
  it("resolves the initial session and exposes sign in / out", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.signIn("a@b.com", "pw");
    });
    expect(authMock.signInWithPassword).toHaveBeenCalledWith({ email: "a@b.com", password: "pw" });

    await act(async () => {
      await result.current.signOut();
    });
    expect(authMock.signOut).toHaveBeenCalled();
  });

  it("returns the error message from a failed sign in", async () => {
    authMock.signInWithPassword.mockResolvedValueOnce({
      error: { message: "Invalid login" },
    } as never);
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: { error: string | null } = { error: null };
    await act(async () => {
      outcome = await result.current.signIn("a", "b");
    });
    expect(outcome).toEqual({ error: "Invalid login" });
  });

  it("throws when used outside the provider", () => {
    expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);
  });
});
