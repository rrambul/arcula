import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { requestPasswordReset } from "@/lib/auth/auth-api";
import { setSession } from "@/lib/auth/session";
import { useAuthStatus } from "@/lib/auth/use-auth-status";
import { ApiError } from "@/lib/api-error";
import {
  jsonResponse,
  makeAuthSession,
  makeAuthUser,
  useQueryLoadingStub,
  useQueryStub,
} from "@/test-utils";
import { SettingsForgotPassword } from "./settings-forgot-password";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/auth/auth-api", () => ({ requestPasswordReset: vi.fn() }));
vi.mock("@/lib/auth/use-auth-status", () => ({ useAuthStatus: vi.fn() }));
const mockRequestReset = vi.mocked(requestPasswordReset);

function status(emailEnabled: boolean) {
  vi.mocked(useAuthStatus).mockReturnValue(
    useQueryStub({ needsSetup: false, signupOpen: true, emailEnabled }) as never,
  );
}

const signIn = () =>
  setSession(makeAuthSession({ user: makeAuthUser({ email: "sam@example.com" }) }));

const button = () => screen.getByRole("button", { name: "Forgot your current password?" });

beforeEach(() => {
  vi.clearAllMocks();
  // Without a session the hook asks who is signed in; nobody is.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => jsonResponse({ message: "Unauthorized" }, 401)),
  );
  status(true);
});

afterEach(() => vi.unstubAllGlobals());

describe("SettingsForgotPassword", () => {
  it("mails a reset link to the signed-in account, in the UI's language", async () => {
    const user = userEvent.setup();
    mockRequestReset.mockResolvedValue(undefined);
    signIn();
    render(<SettingsForgotPassword />);

    await user.click(button());

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "If an account exists for sam@example.com, a password reset link is on its way.",
      ),
    );
    expect(mockRequestReset).toHaveBeenCalledWith("sam@example.com", "en");
    expect(button()).toBeEnabled();
  });

  it("is disabled while the link is being sent", async () => {
    const user = userEvent.setup();
    let finish: () => void = () => {};
    mockRequestReset.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    signIn();
    render(<SettingsForgotPassword />);

    await user.click(button());

    await waitFor(() => expect(button()).toBeDisabled());
    await act(async () => finish());
    expect(button()).toBeEnabled();
  });

  it("toasts the refusal in the app's words", async () => {
    const user = userEvent.setup();
    mockRequestReset.mockRejectedValue(new ApiError("Too Many Requests", 429, null));
    signIn();
    render(<SettingsForgotPassword />);

    await user.click(button());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Too many attempts in a row. Wait a few minutes and try again.",
      ),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(button()).toBeEnabled();
  });

  it("is hidden when the server cannot send email", () => {
    status(false);
    signIn();
    render(<SettingsForgotPassword />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("is hidden while the install's status loads", () => {
    vi.mocked(useAuthStatus).mockReturnValue(useQueryLoadingStub() as never);
    signIn();
    render(<SettingsForgotPassword />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("is hidden until the account's email is known", () => {
    render(<SettingsForgotPassword />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
