import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { createClient } from "@/lib/supabase/client";
import { capturePageview, identifyUser, initAnalytics, resetAnalytics } from "@/lib/analytics";
import { AnalyticsProvider } from "./analytics-provider";

vi.mock("@/lib/analytics", () => ({
  initAnalytics: vi.fn(),
  capturePageview: vi.fn(),
  identifyUser: vi.fn(),
  resetAnalytics: vi.fn(),
}));

const nav = { pathname: "/chat" };
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams("ask=how+much+do+I+owe"),
}));

type AuthCallback = (event: string, session: unknown) => void;
const auth = { callback: null as AuthCallback | null, unsubscribe: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  auth.callback = null;
  nav.pathname = "/chat";
  vi.mocked(createClient).mockReturnValue({
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { user: { id: "u1", email: "sam@example.com" } } },
      }),
      onAuthStateChange: vi.fn((cb: AuthCallback) => {
        auth.callback = cb;
        return { data: { subscription: { unsubscribe: auth.unsubscribe } } };
      }),
    },
  } as any);
});

describe("AnalyticsProvider", () => {
  it("identifies the user by id only — never the email", async () => {
    render(<AnalyticsProvider>x</AnalyticsProvider>);
    expect(initAnalytics).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(identifyUser).toHaveBeenCalledWith("u1"));
    expect(vi.mocked(identifyUser).mock.calls[0]).toHaveLength(1);

    auth.callback!("SIGNED_IN", { user: { id: "u2", email: "other@example.com" } });
    expect(identifyUser).toHaveBeenLastCalledWith("u2");
    expect(vi.mocked(identifyUser).mock.calls.at(-1)).toHaveLength(1);
    expect(JSON.stringify(vi.mocked(identifyUser).mock.calls)).not.toContain("example.com");
  });

  it("resets analytics on SIGNED_OUT", () => {
    render(<AnalyticsProvider>x</AnalyticsProvider>);
    auth.callback!("SIGNED_OUT", null);
    expect(resetAnalytics).toHaveBeenCalledTimes(1);
  });

  it("sends the pathname only, without the query string", async () => {
    render(<AnalyticsProvider>x</AnalyticsProvider>);
    await waitFor(() => expect(capturePageview).toHaveBeenCalledWith("/chat"));
    expect(JSON.stringify(vi.mocked(capturePageview).mock.calls)).not.toContain("ask=");
  });

  it("unsubscribes from auth changes on unmount", () => {
    const { unmount } = render(<AnalyticsProvider>x</AnalyticsProvider>);
    unmount();
    expect(auth.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
