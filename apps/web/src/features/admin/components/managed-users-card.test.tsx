import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserRole } from "@arcula/shared-types";
import {
  makeManagedUser,
  useQueryErrorStub,
  useQueryLoadingStub,
  useQueryStub,
} from "@/test-utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { ManagedUsersCard } from "./managed-users-card";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from "sonner";

const stubs = vi.hoisted(() => ({
  update: { mutate: vi.fn(), isPending: false },
  remove: { mutate: vi.fn(), isPending: false },
  resetLink: {
    mutate: vi.fn(),
    reset: vi.fn(),
    isPending: false,
    data: undefined as undefined | { url: string; expiresAt: string },
  },
}));

vi.mock("../api/use-admin", () => ({
  useManagedUsers: vi.fn(),
  useUpdateManagedUser: () => stubs.update,
  useDeleteManagedUser: () => stubs.remove,
  useCreateResetLink: () => stubs.resetLink,
}));
import { useManagedUsers } from "../api/use-admin";

const self = makeManagedUser({
  id: "admin-1",
  displayName: "Sam",
  email: "sam@example.com",
  role: UserRole.ADMIN,
  createdAt: "2026-10-01T12:00:00.000Z",
});
const bia = makeManagedUser({ id: "user-2", displayName: "Bia", email: "bia@example.com" });
const caio = makeManagedUser({
  id: "user-3",
  displayName: "Caio",
  email: "caio@example.com",
  role: UserRole.ADMIN,
  disabledAt: "2026-12-01T00:00:00.000Z",
  createdAt: "2026-12-05T12:00:00.000Z",
});

async function menuItem(user: ReturnType<typeof userEvent.setup>, trigger: string, label: string) {
  await user.click(screen.getByRole("button", { name: trigger }));
  return screen.getByRole("menuitem", { name: label });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useIsMobile).mockReturnValue(false);
  stubs.resetLink.data = undefined;
  vi.mocked(useManagedUsers).mockReturnValue(useQueryStub([caio, bia, self]) as any);
});

describe("ManagedUsersCard", () => {
  it("shows a skeleton while loading, and a retry when the list fails", async () => {
    const user = userEvent.setup();
    vi.mocked(useManagedUsers).mockReturnValue(useQueryLoadingStub() as any);
    const { rerender } = render(<ManagedUsersCard selfId="admin-1" />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    const error = useQueryErrorStub("boom");
    vi.mocked(useManagedUsers).mockReturnValue(error as any);
    rerender(<ManagedUsersCard selfId="admin-1" />);
    expect(screen.getByText("Couldn't load the users.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(error.refetch).toHaveBeenCalled();
  });

  it("lists the admin first, marked as you, with role and disabled badges", () => {
    render(<ManagedUsersCard selfId="admin-1" />);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getByRole("rowheader").textContent)).toEqual([
      "SamYou",
      "Bia",
      "Caio",
    ]);
    expect(within(rows[0]!).getByText("Admin")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("Member")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("Disabled")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("bia@example.com")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("11/2/26")).toBeInTheDocument();
  });

  it("gives every other user an actions menu, and the admin's own row none", () => {
    render(<ManagedUsersCard selfId="admin-1" />);
    expect(screen.queryByRole("button", { name: "Actions for Sam" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Actions for Bia" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Actions for Caio" })).toBeInTheDocument();
  });

  it("makes a member an admin, and an admin a member", async () => {
    const user = userEvent.setup();
    stubs.update.mutate.mockImplementation((_v, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    render(<ManagedUsersCard selfId="admin-1" />);
    await user.click(await menuItem(user, "Actions for Bia", "Make admin"));
    expect(stubs.update.mutate).toHaveBeenCalledWith(
      { id: "user-2", data: { role: "ADMIN" } },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenCalledWith("Bia is now an admin");

    await user.click(await menuItem(user, "Actions for Caio", "Make member"));
    expect(stubs.update.mutate).toHaveBeenLastCalledWith(
      { id: "user-3", data: { role: "MEMBER" } },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenLastCalledWith("Caio is now a member");
    stubs.update.mutate.mockReset();
  });

  it("disables an active user and enables a disabled one", async () => {
    const user = userEvent.setup();
    stubs.update.mutate.mockImplementation((_v, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    render(<ManagedUsersCard selfId="admin-1" />);
    await user.click(await menuItem(user, "Actions for Bia", "Disable"));
    expect(stubs.update.mutate).toHaveBeenCalledWith(
      { id: "user-2", data: { disabled: true } },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenCalledWith("Bia can no longer sign in");

    await user.click(await menuItem(user, "Actions for Caio", "Enable"));
    expect(stubs.update.mutate).toHaveBeenLastCalledWith(
      { id: "user-3", data: { disabled: false } },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenLastCalledWith("Caio can sign in again");
    stubs.update.mutate.mockReset();
  });

  it("confirms before deleting a user, says all their data goes, then closes", async () => {
    const user = userEvent.setup();
    stubs.remove.mutate.mockImplementation((_v, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    render(<ManagedUsersCard selfId="admin-1" />);
    await user.click(await menuItem(user, "Actions for Bia", "Delete user"));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Delete Bia?")).toBeInTheDocument();
    expect(within(dialog).getByText(/bia@example.com and all of its data/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(stubs.remove.mutate).toHaveBeenCalledWith("user-2", expect.anything());
    expect(toast.success).toHaveBeenCalledWith("User deleted");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    stubs.remove.mutate.mockReset();
  });

  it("opens the reset link dialog for the chosen user", async () => {
    const user = userEvent.setup();
    render(<ManagedUsersCard selfId="admin-1" />);
    await user.click(await menuItem(user, "Actions for Bia", "Make reset link"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Reset link for Bia");
    await user.click(screen.getByRole("button", { name: "Make link" }));
    expect(stubs.resetLink.mutate).toHaveBeenCalledWith("user-2");
  });

  it("stacks the users on a phone, with the same actions", async () => {
    const user = userEvent.setup();
    vi.mocked(useIsMobile).mockReturnValue(true);
    render(<ManagedUsersCard selfId="admin-1" />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(within(items[0]!).getByText("You")).toBeInTheDocument();
    expect(within(items[1]!).getByText("Joined 11/2/26")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Actions for Sam" })).not.toBeInTheDocument();
    await user.click(await menuItem(user, "Actions for Bia", "Disable"));
    expect(stubs.update.mutate).toHaveBeenCalledWith(
      { id: "user-2", data: { disabled: true } },
      expect.anything(),
    );
  });
});
