import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render } from "@testing-library/react";
import { UserRole } from "@arcula/shared-types";
import { clearSession, setSession } from "@/lib/auth/session";
import { clearLocalUserData } from "@/lib/clear-user-data";
import { createQueryWrapper } from "@/test-utils";
import { SessionCleanupProvider } from "./session-cleanup-provider";

vi.mock("@/lib/clear-user-data", () => ({ clearLocalUserData: vi.fn() }));

const signIn = () =>
  act(() =>
    setSession({
      accessToken: "token",
      expiresIn: 900,
      user: { id: "u1", email: "a@b.co", role: UserRole.MEMBER },
    }),
  );

beforeEach(() => vi.clearAllMocks());

describe("SessionCleanupProvider", () => {
  it("renders its children", () => {
    const { getByText } = render(
      <SessionCleanupProvider>
        <span>child</span>
      </SessionCleanupProvider>,
      { wrapper: createQueryWrapper() },
    );
    expect(getByText("child")).toBeInTheDocument();
  });

  it("clears the user's local data when the session ends, and only then", () => {
    render(<SessionCleanupProvider>x</SessionCleanupProvider>, { wrapper: createQueryWrapper() });

    signIn();
    // A refreshed token for the same user is not a sign-out.
    signIn();
    expect(clearLocalUserData).not.toHaveBeenCalled();

    act(() => clearSession());
    expect(clearLocalUserData).toHaveBeenCalledTimes(1);
    expect(clearLocalUserData).toHaveBeenCalledWith(
      expect.objectContaining({ clear: expect.any(Function) }),
    );
  });

  it("clears for a user who was already signed in when it mounted", () => {
    signIn();
    render(<SessionCleanupProvider>x</SessionCleanupProvider>, { wrapper: createQueryWrapper() });

    act(() => clearSession());
    expect(clearLocalUserData).toHaveBeenCalledTimes(1);
  });

  it("stops listening on unmount", () => {
    const { unmount } = render(<SessionCleanupProvider>x</SessionCleanupProvider>, {
      wrapper: createQueryWrapper(),
    });
    signIn();
    unmount();

    clearSession();
    expect(clearLocalUserData).not.toHaveBeenCalled();
  });
});
