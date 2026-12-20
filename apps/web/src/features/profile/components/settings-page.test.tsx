import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { SettingsPage } from "./settings-page";
import { useQueryStub, useQueryLoadingStub, useQueryErrorStub } from "@/test-utils";

const { mockQueryClient } = vi.hoisted(() => ({ mockQueryClient: { clear: vi.fn() } }));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => mockQueryClient,
}));
vi.mock("@/lib/clear-user-data", () => ({ clearLocalUserData: vi.fn() }));
import { clearLocalUserData } from "@/lib/clear-user-data";

const { updateStub, deleteStub, exportStub } = vi.hoisted(() => {
  const make = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false });
  return { updateStub: make(), deleteStub: make(), exportStub: make() };
});

vi.mock("../api/use-profile", () => ({
  useProfile: vi.fn(() => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() })),
  useUpdateProfile: () => updateStub,
  useDeleteAccount: () => deleteStub,
  useExportData: () => exportStub,
}));

// The devices card has its own tests; here it only needs an empty list.
vi.mock("../api/use-sessions", () => ({
  useSessions: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useRevokeSession: () => ({ mutate: vi.fn(), isPending: false }),
}));

// The Drive card has its own hooks and tests; here it only has to be on the page.
vi.mock("@/features/google-drive", () => ({
  GoogleDriveSection: () => <div>Google Drive card</div>,
}));

vi.mock("@/lib/auth/auth-api", () => ({
  changePassword: vi.fn(),
  requestPasswordReset: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/lib/auth/use-auth-status", () => ({ useAuthStatus: vi.fn() }));
import { changePassword, requestPasswordReset, signOut } from "@/lib/auth/auth-api";
import { useAuthStatus } from "@/lib/auth/use-auth-status";
import { setSession } from "@/lib/auth/session";
import { ApiError } from "@/lib/api-error";
import { makeAuthSession, makeAuthUser } from "@/test-utils";
import { UserRole } from "@arcula/shared-types";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from "sonner";

import { useProfile } from "../api/use-profile";

vi.mock("@/features/ai-status", () => ({
  SettingsAiSection: () => <div>AI settings</div>,
}));
const mockUseProfile = vi.mocked(useProfile);

const mockProfile = {
  id: "user-1",
  displayName: "John Doe",
  currency: "BRL",
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mockUseProfile.mockReturnValue(useQueryStub(mockProfile) as any);
  vi.mocked(useAuthStatus).mockReturnValue(
    useQueryStub({ needsSetup: false, signupOpen: false, emailEnabled: true }) as any,
  );
  vi.mocked(changePassword).mockResolvedValue(undefined);
  vi.mocked(requestPasswordReset).mockResolvedValue(undefined);
  vi.mocked(signOut).mockResolvedValue(undefined);
  setSession(makeAuthSession({ user: makeAuthUser({ email: "sam@example.com" }) }));
});

describe("SettingsPage", () => {
  it("shows the page while the profile loads, with only the profile form waiting", () => {
    mockUseProfile.mockReturnValue(useQueryLoadingStub() as any);
    render(<SettingsPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Display name")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toBeInTheDocument();
  });

  it("keeps every other section when the profile fails to load, with a retry in its card", () => {
    const stub = useQueryErrorStub("Internal server error");
    mockUseProfile.mockReturnValue(stub as any);
    render(<SettingsPage />);
    expect(screen.getByText("Couldn't load your profile.")).toBeInTheDocument();
    // The server's own English text stays out of the message.
    expect(screen.queryByText(/Internal server error/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeInTheDocument();
    fireEvent.click(screen.getByText("Try again"));
    expect(stub.refetch).toHaveBeenCalled();
  });

  it("shows the account's email in the profile card", async () => {
    render(<SettingsPage />);
    expect(await screen.findByText("sam@example.com")).toBeInTheDocument();
  });

  it("keeps Save off until something changed", () => {
    render(<SettingsPage />);
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Jane" } });
    expect(save).toBeEnabled();
  });

  it("says the currency only changes how amounts look", () => {
    render(<SettingsPage />);
    expect(screen.getByLabelText("Currency")).toHaveAccessibleDescription(
      "Changes only how amounts look; nothing is converted.",
    );
  });

  it("outlines h1 then h2 for each section", () => {
    render(<SettingsPage />);
    expect(screen.getByRole("heading", { level: 2, name: "Profile" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Danger zone" })).toBeInTheDocument();
  });

  it("shows the current language as pressed and switches without a reload", () => {
    render(<SettingsPage />);
    const english = screen.getByRole("button", { name: "English" });
    const portuguese = screen.getByRole("button", { name: "Português (BR)" });
    expect(english).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(english);
    expect(refresh).not.toHaveBeenCalled();
    fireEvent.click(portuguese);
    expect(document.cookie).toContain("locale=pt-BR");
    expect(refresh).toHaveBeenCalled();
    document.cookie = "locale=;path=/;max-age=0";
  });

  it("renders profile section with display name and currency", () => {
    render(<SettingsPage />);
    expect(screen.getByRole("heading", { name: "Profile" })).toBeInTheDocument();
    expect(screen.getByLabelText("Display name")).toBeInTheDocument();
    expect(screen.getByLabelText("Currency")).toBeInTheDocument();
  });

  it("links each section from the jump nav", () => {
    render(<SettingsPage />);
    const nav = screen.getByRole("navigation", { name: "Settings" });
    expect(within(nav).getByRole("link", { name: "Profile" })).toHaveAttribute("href", "#profile");
    expect(within(nav).getByRole("link", { name: "Google Drive" })).toHaveAttribute(
      "href",
      "#google-drive",
    );
    expect(within(nav).getByRole("link", { name: "Danger zone" })).toHaveAttribute(
      "href",
      "#danger",
    );
  });

  it("marks the jumped-to section as current", () => {
    render(<SettingsPage />);
    const nav = screen.getByRole("navigation", { name: "Settings" });
    const passwordLink = within(nav).getByRole("link", { name: "Password" });
    expect(passwordLink).not.toHaveAttribute("aria-current");
    fireEvent.click(passwordLink);
    expect(passwordLink).toHaveAttribute("aria-current", "true");
  });

  it("renders the feature tips toggle, defaulting to on", () => {
    window.localStorage.clear();
    render(<SettingsPage />);
    const toggle = screen.getByRole("switch", {
      name: "Show the new-guide dot on the help button",
    });
    expect(toggle).toBeInTheDocument();
    expect(toggle).toBeChecked();
  });

  it("persists the feature tips preference when toggled off", () => {
    window.localStorage.clear();
    render(<SettingsPage />);
    const toggle = screen.getByRole("switch", {
      name: "Show the new-guide dot on the help button",
    });
    fireEvent.click(toggle);
    expect(window.localStorage.getItem("arcula:guides:nudges")).toBe("false");
  });

  it("lists the signed-in devices for everyone, linked from the jump nav", () => {
    render(<SettingsPage />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Signed-in devices" }),
    ).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Settings" });
    expect(within(nav).getByRole("link", { name: "Devices" })).toHaveAttribute("href", "#devices");
  });

  it("hides the Users section and its nav link from a member", () => {
    render(<SettingsPage />);
    expect(screen.queryByRole("heading", { level: 2, name: "Users" })).not.toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Settings" });
    expect(within(nav).queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
  });

  it("shows an admin the Users section, linking to the users page", () => {
    setSession(makeAuthSession({ user: makeAuthUser({ role: UserRole.ADMIN }) }));
    render(<SettingsPage />);
    expect(screen.getByRole("heading", { level: 2, name: "Users" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage users" })).toHaveAttribute(
      "href",
      "/settings/users",
    );
    const nav = screen.getByRole("navigation", { name: "Settings" });
    expect(within(nav).getByRole("link", { name: "Users" })).toHaveAttribute("href", "#users");
  });

  it("renders the Google Drive section", () => {
    render(<SettingsPage />);
    expect(screen.getByText("Google Drive card")).toBeInTheDocument();
  });

  it("renders password section", () => {
    render(<SettingsPage />);
    expect(screen.getByRole("heading", { name: "Password" })).toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm new password")).toBeInTheDocument();
  });

  it("renders data export section", () => {
    render(<SettingsPage />);
    expect(screen.getByRole("heading", { name: "Export data" })).toBeInTheDocument();
    expect(screen.getByText("Download my data")).toBeInTheDocument();
  });

  it("renders danger zone section", () => {
    render(<SettingsPage />);
    expect(screen.getByRole("heading", { name: "Danger zone" })).toBeInTheDocument();
    expect(screen.getByText("Delete account")).toBeInTheDocument();
  });

  it("opens delete confirmation dialog", () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByText("Delete account"));
    expect(screen.getByText(/This action is permanent/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("DELETE")).toBeInTheDocument();
  });

  it("disables delete button until confirmation is typed", () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByText("Delete account"));

    const confirmButtons = screen.getAllByText("Delete account");
    const dialogDeleteButton = confirmButtons[confirmButtons.length - 1]!;
    expect(dialogDeleteButton).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText("DELETE"), {
      target: { value: "DELETE" },
    });

    expect(dialogDeleteButton).toBeEnabled();
  });

  it("saves profile changes via the update mutation, then takes them as the new baseline", async () => {
    updateStub.mutate.mockImplementation((_v: unknown, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    render(<SettingsPage />);
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Jane" } });
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() => expect(updateStub.mutate).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("Profile updated");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled(),
    );
    expect(screen.getByLabelText("Display name")).toHaveValue("Jane");
    updateStub.mutate.mockReset();
  });

  it("states the password rule up front and leaves validation to the app, not the browser", () => {
    render(<SettingsPage />);
    const field = screen.getByLabelText("New password");
    expect(field).toHaveAccessibleDescription("At least 8 characters");
    expect(field).not.toHaveAttribute("minlength");
    expect(field.closest("form")).toHaveAttribute("novalidate");
  });

  it("marks the current password invalid when it is wrong", async () => {
    vi.mocked(changePassword).mockRejectedValueOnce(new ApiError("Wrong password", 403, null));
    render(<SettingsPage />);
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "wrong" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "newpass12" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "newpass12" },
    });
    fireEvent.click(screen.getByText("Change password"));
    await waitFor(() =>
      expect(screen.getByLabelText("Current password")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(screen.getByLabelText("New password")).not.toHaveAttribute("aria-invalid");
  });

  it("emails a reset link from 'forgot your current password'", async () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Forgot your current password?" }));
    await waitFor(() => expect(requestPasswordReset).toHaveBeenCalledWith("sam@example.com", "en"));
    expect(toast.success).toHaveBeenCalled();
  });

  it("rejects mismatched passwords", async () => {
    render(<SettingsPage />);
    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "current123" },
    });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "newpassword1" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "different1234" },
    });
    fireEvent.click(screen.getByText("Change password"));
    // Validation runs through the form resolver, which is async.
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("says the sign-in expired, not that a reset link did, when the session is gone", async () => {
    vi.mocked(changePassword).mockRejectedValueOnce(new ApiError("Unauthorized", 401, null));
    render(<SettingsPage />);
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "current1!" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "newpass12" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "newpass12" },
    });
    fireEvent.click(screen.getByText("Change password"));

    expect(
      await screen.findByText("Your session has expired. Sign in again to change your password."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/reset link/i)).not.toBeInTheDocument();
  });

  it("clears the fields after a successful change", async () => {
    render(<SettingsPage />);
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "current1!" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "newpass12" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "newpass12" },
    });
    fireEvent.click(screen.getByText("Change password"));
    await waitFor(() => expect(screen.getByLabelText("New password")).toHaveValue(""));
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("triggers data export, saving a file named in the UI's language", () => {
    const createUrl = vi.fn(() => "blob:x");
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    let fileName = "";
    click.mockImplementation(function (this: HTMLAnchorElement) {
      fileName = this.download;
    });
    exportStub.mutate.mockImplementation((_v: unknown, opts: { onSuccess: (d: unknown) => void }) =>
      opts.onSuccess({ transactions: [] }),
    );
    try {
      render(<SettingsPage />);
      fireEvent.click(screen.getByText("Download my data"));
      expect(exportStub.mutate).toHaveBeenCalled();
      expect(fileName).toMatch(/^arcula-data-\d{4}-\d{2}-\d{2}\.json$/);
    } finally {
      click.mockRestore();
      exportStub.mutate.mockReset();
    }
  });

  it("clears the typed word when the delete dialog closes, and accepts any case", () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByText("Delete account"));
    const input = screen.getByPlaceholderText("DELETE");
    fireEvent.change(input, { target: { value: " delete " } });
    const buttons = screen.getAllByText("Delete account");
    expect(buttons[buttons.length - 1]!).toBeEnabled();

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(screen.getByText("Delete account"));
    expect(screen.getByPlaceholderText("DELETE")).toHaveValue("");
  });

  it("offers to export the data from inside the delete dialog", () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByText("Delete account"));
    fireEvent.click(screen.getByRole("button", { name: "Export my data first" }));
    expect(exportStub.mutate).toHaveBeenCalled();
  });

  it("deletes the account once DELETE is confirmed", () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByText("Delete account"));
    fireEvent.change(screen.getByPlaceholderText("DELETE"), { target: { value: "DELETE" } });
    const buttons = screen.getAllByText("Delete account");
    fireEvent.click(buttons[buttons.length - 1]!);
    expect(deleteStub.mutate).toHaveBeenCalled();
  });

  it("changes the password when the current one is valid", async () => {
    render(<SettingsPage />);
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "current1!" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "newpass12" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "newpass12" },
    });
    fireEvent.click(screen.getByText("Change password"));
    await waitFor(() => expect(changePassword).toHaveBeenCalledWith("current1!", "newpass12"));
    expect(toast.success).toHaveBeenCalledWith("Password updated");
  });

  it("surfaces an error when the current password is incorrect", async () => {
    vi.mocked(changePassword).mockRejectedValueOnce(new ApiError("Wrong password", 403, null));
    render(<SettingsPage />);
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "wrong" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "newpass12" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "newpass12" },
    });
    fireEvent.click(screen.getByText("Change password"));
    await waitFor(() =>
      expect(screen.getByText("Current password is incorrect")).toBeInTheDocument(),
    );
    expect(screen.queryByText("Wrong password")).not.toBeInTheDocument();
  });

  it("signs out, clears cached user data and hard-redirects after the account is deleted", async () => {
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    deleteStub.mutate.mockImplementation((_v: unknown, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    try {
      render(<SettingsPage />);
      fireEvent.click(screen.getByText("Delete account"));
      fireEvent.change(screen.getByPlaceholderText("DELETE"), { target: { value: "DELETE" } });
      const buttons = screen.getAllByText("Delete account");
      fireEvent.click(buttons[buttons.length - 1]!);
      await waitFor(() => expect(assign).toHaveBeenCalledWith("/login"));
      expect(signOut).toHaveBeenCalledTimes(1);
      expect(clearLocalUserData).toHaveBeenCalledWith(mockQueryClient);
    } finally {
      assign.mockRestore();
    }
  });
});
