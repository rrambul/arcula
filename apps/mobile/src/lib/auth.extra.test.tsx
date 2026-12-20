import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const { authMock } = vi.hoisted(() => ({
  authMock: {
    getSession: vi.fn(async () => ({ data: { session: null } })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signUp: vi.fn(async () => ({ error: null })),
    resetPasswordForEmail: vi.fn(async () => ({ error: null })),
    updateUser: vi.fn(async () => ({ error: null })),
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

describe("AuthProvider / useAuth — signUp / resetPassword / updatePassword", () => {
  it("signUp calls supabase.auth.signUp and returns no error on success", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: { error: string | null } = { error: "unset" };
    await act(async () => {
      outcome = await result.current.signUp("a@b.com", "pw");
    });
    expect(authMock.signUp).toHaveBeenCalledWith({ email: "a@b.com", password: "pw" });
    expect(outcome).toEqual({ error: null });
  });

  it("signUp returns the error message from a failed sign up", async () => {
    authMock.signUp.mockResolvedValueOnce({
      error: { message: "User already registered" },
    } as never);
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: { error: string | null } = { error: null };
    await act(async () => {
      outcome = await result.current.signUp("a@b.com", "pw");
    });
    expect(outcome).toEqual({ error: "User already registered" });
  });

  it("resetPassword calls resetPasswordForEmail with a redirect URL and returns no error", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: { error: string | null } = { error: "unset" };
    await act(async () => {
      outcome = await result.current.resetPassword("a@b.com");
    });
    expect(authMock.resetPasswordForEmail).toHaveBeenCalledWith("a@b.com", {
      redirectTo: expect.any(String),
    });
    expect(outcome).toEqual({ error: null });
  });

  it("resetPassword returns the error message from a failed reset", async () => {
    authMock.resetPasswordForEmail.mockResolvedValueOnce({
      error: { message: "Email not found" },
    } as never);
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: { error: string | null } = { error: null };
    await act(async () => {
      outcome = await result.current.resetPassword("a@b.com");
    });
    expect(outcome).toEqual({ error: "Email not found" });
  });

  it("updatePassword calls supabase.auth.updateUser and returns no error on success", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: { error: string | null } = { error: "unset" };
    await act(async () => {
      outcome = await result.current.updatePassword("newpw");
    });
    expect(authMock.updateUser).toHaveBeenCalledWith({ password: "newpw" });
    expect(outcome).toEqual({ error: null });
  });

  it("updatePassword returns the error message from a failed update", async () => {
    authMock.updateUser.mockResolvedValueOnce({ error: { message: "Weak password" } } as never);
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: { error: string | null } = { error: null };
    await act(async () => {
      outcome = await result.current.updatePassword("123");
    });
    expect(outcome).toEqual({ error: "Weak password" });
  });
});
