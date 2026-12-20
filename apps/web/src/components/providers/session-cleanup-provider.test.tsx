import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { createClient } from "@/lib/supabase/client";
import { clearLocalUserData } from "@/lib/clear-user-data";
import { createQueryWrapper } from "@/test-utils";
import { SessionCleanupProvider } from "./session-cleanup-provider";

vi.mock("@/lib/clear-user-data", () => ({ clearLocalUserData: vi.fn() }));

type AuthCallback = (event: string, session: unknown) => void;
const auth = { callback: null as AuthCallback | null, unsubscribe: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  auth.callback = null;
  vi.mocked(createClient).mockReturnValue({
    auth: {
      onAuthStateChange: vi.fn((cb: AuthCallback) => {
        auth.callback = cb;
        return { data: { subscription: { unsubscribe: auth.unsubscribe } } };
      }),
    },
  } as any);
});

describe("SessionCleanupProvider", () => {
  it("renders its children and subscribes to auth changes", () => {
    const { getByText } = render(
      <SessionCleanupProvider>
        <span>child</span>
      </SessionCleanupProvider>,
      { wrapper: createQueryWrapper() },
    );
    expect(getByText("child")).toBeInTheDocument();
    expect(auth.callback).toBeTypeOf("function");
  });

  it("clears the user's local data on SIGNED_OUT and only then", () => {
    render(<SessionCleanupProvider>x</SessionCleanupProvider>, { wrapper: createQueryWrapper() });

    auth.callback!("SIGNED_IN", { user: { id: "u1" } });
    auth.callback!("TOKEN_REFRESHED", { user: { id: "u1" } });
    expect(clearLocalUserData).not.toHaveBeenCalled();

    auth.callback!("SIGNED_OUT", null);
    expect(clearLocalUserData).toHaveBeenCalledTimes(1);
    expect(clearLocalUserData).toHaveBeenCalledWith(
      expect.objectContaining({ clear: expect.any(Function) }),
    );
  });

  it("unsubscribes on unmount", () => {
    const { unmount } = render(<SessionCleanupProvider>x</SessionCleanupProvider>, {
      wrapper: createQueryWrapper(),
    });
    unmount();
    expect(auth.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
