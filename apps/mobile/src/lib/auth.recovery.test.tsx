import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const { authMock, linking } = vi.hoisted(() => ({
  authMock: {
    getSession: vi.fn(async () => ({ data: { session: null } })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    exchangeCodeForSession: vi.fn(async () => ({ data: { session: null }, error: null })),
  },
  linking: { url: null as string | null },
}));

vi.mock("./supabase", () => ({ supabase: { auth: authMock } }));
vi.mock("expo-linking", () => ({
  createURL: (path: string) => `arcula://${path}`,
  useLinkingURL: () => linking.url,
}));
// The global setup mocks @/lib/auth for screen tests; here we exercise the real one.
vi.unmock("@/lib/auth");
import { router } from "expo-router";
import { AuthProvider, useAuth } from "./auth";

beforeEach(() => {
  vi.clearAllMocks();
  linking.url = null;
  authMock.getSession.mockResolvedValue({ data: { session: null } });
  authMock.exchangeCodeForSession.mockResolvedValue({
    data: { session: null },
    error: null,
  });
});

describe("AuthProvider — password-recovery deep link", () => {
  it("does nothing without an incoming URL", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.recovering).toBe(false);
    expect(result.current.recoveryError).toBeNull();
    expect(authMock.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("ignores deep links that are not auth redirects", async () => {
    linking.url = "arcula://new-transaction";
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(authMock.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("exchanges the code and routes to /update-password once the session check is done", async () => {
    let resolveExchange: (v: unknown) => void = () => undefined;
    authMock.exchangeCodeForSession.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveExchange = resolve;
      }) as never,
    );
    linking.url = "arcula://update-password?code=pkce-code";

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.recovering).toBe(true));
    expect(authMock.exchangeCodeForSession).toHaveBeenCalledWith("pkce-code");

    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/update-password"));

    await act(async () => {
      resolveExchange({ data: { session: {} }, error: null });
    });
    expect(result.current.recovering).toBe(false);
    expect(result.current.recoveryError).toBeNull();
  });

  it("exchanges a non-recovery code without routing anywhere", async () => {
    linking.url = "arcula://?code=signup-code";
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.recovering).toBe(false));
    expect(authMock.exchangeCodeForSession).toHaveBeenCalledWith("signup-code");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("exposes the exchange error when the code is rejected", async () => {
    authMock.exchangeCodeForSession.mockResolvedValueOnce({
      data: { session: null },
      error: { message: "invalid flow state" },
    } as never);
    linking.url = "arcula://update-password?code=stale";

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.recoveryError).toBe("invalid flow state"));
    expect(result.current.recovering).toBe(false);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/update-password"));
  });

  it("surfaces an error link without calling the exchange", async () => {
    linking.url =
      "arcula://update-password?error=access_denied&error_description=Email+link+is+invalid+or+has+expired";
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() =>
      expect(result.current.recoveryError).toBe("Email link is invalid or has expired"),
    );
    expect(authMock.exchangeCodeForSession).not.toHaveBeenCalled();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/update-password"));
  });

  it("falls back to the error code when the link has no description", async () => {
    linking.url = "arcula://update-password?error=access_denied";
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.recoveryError).toBe("access_denied"));
  });

  it("handles the same URL only once across re-renders", async () => {
    linking.url = "arcula://update-password?code=once";
    const { result, rerender } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.recovering).toBe(false));
    rerender();
    rerender();
    expect(authMock.exchangeCodeForSession).toHaveBeenCalledTimes(1);
  });
});
