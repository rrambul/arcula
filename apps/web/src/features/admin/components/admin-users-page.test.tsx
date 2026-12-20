import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { SignupMode, UserRole } from "@arcula/shared-types";
import { makeAuthUser, makeManagedUser, useMutationStub, useQueryStub } from "@/test-utils";
import { AdminUsersPage } from "./admin-users-page";

vi.mock("@/lib/auth/use-auth-user", () => ({ useAuthUser: vi.fn() }));
import { useAuthUser } from "@/lib/auth/use-auth-user";

vi.mock("../api/use-admin", () => ({
  useManagedUsers: vi.fn(),
  useUpdateManagedUser: vi.fn(),
  useDeleteManagedUser: vi.fn(),
  useCreateResetLink: vi.fn(),
  useInvites: vi.fn(),
  useCreateInvite: vi.fn(),
  useDeleteInvite: vi.fn(),
  useInstanceSettings: vi.fn(),
  useUpdateInstanceSettings: vi.fn(),
}));
import * as adminApi from "../api/use-admin";

beforeEach(() => {
  vi.clearAllMocks();
  const mutation = () => ({ ...useMutationStub(), reset: vi.fn(), data: undefined });
  vi.mocked(adminApi.useManagedUsers).mockReturnValue(
    useQueryStub([
      makeManagedUser({ id: "admin-1", displayName: "Sam", role: UserRole.ADMIN }),
    ]) as any,
  );
  vi.mocked(adminApi.useInvites).mockReturnValue(useQueryStub([]) as any);
  vi.mocked(adminApi.useInstanceSettings).mockReturnValue(
    useQueryStub({ signupMode: SignupMode.INVITE_ONLY }) as any,
  );
  for (const hook of [
    adminApi.useUpdateManagedUser,
    adminApi.useDeleteManagedUser,
    adminApi.useCreateResetLink,
    adminApi.useCreateInvite,
    adminApi.useDeleteInvite,
    adminApi.useUpdateInstanceSettings,
  ]) {
    vi.mocked(hook).mockReturnValue(mutation() as any);
  }
});

describe("AdminUsersPage", () => {
  it("waits for the signed-in user before showing or fetching anything", () => {
    vi.mocked(useAuthUser).mockReturnValue(null);
    render(<AdminUsersPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Users" })).toBeInTheDocument();
    expect(screen.queryByText("Only an admin can manage users")).not.toBeInTheDocument();
    expect(adminApi.useManagedUsers).not.toHaveBeenCalled();
  });

  it("tells a member only an admin can manage users, and fetches nothing", () => {
    vi.mocked(useAuthUser).mockReturnValue(makeAuthUser({ role: UserRole.MEMBER }));
    render(<AdminUsersPage />);
    expect(screen.getByText("Only an admin can manage users")).toBeInTheDocument();
    expect(adminApi.useManagedUsers).not.toHaveBeenCalled();
    expect(adminApi.useInvites).not.toHaveBeenCalled();
    expect(adminApi.useInstanceSettings).not.toHaveBeenCalled();
  });

  it("shows an admin the accounts, invites and sign-up cards", () => {
    vi.mocked(useAuthUser).mockReturnValue(makeAuthUser({ id: "admin-1", role: UserRole.ADMIN }));
    render(<AdminUsersPage />);
    expect(screen.getByRole("heading", { level: 2, name: "Accounts" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Invites" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Sign-up" })).toBeInTheDocument();
    expect(screen.getByText("Sam")).toBeInTheDocument();
  });

  it("links back to settings", () => {
    vi.mocked(useAuthUser).mockReturnValue(null);
    render(<AdminUsersPage />);
    expect(screen.getByRole("link", { name: "Back to settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
  });
});
