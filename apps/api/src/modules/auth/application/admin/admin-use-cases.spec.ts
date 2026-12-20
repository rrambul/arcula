import { BadRequestException, NotFoundException } from "@nestjs/common";
import { SignupMode, UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import type { AuthConfig } from "../../../../infrastructure/auth/auth-config";
import type { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import type { DeleteAccountUseCase } from "../../../profile/application/commands/delete-account.use-case";
import { ADMIN_RESET_TTL_MS, type ResetLinks } from "../reset-links";
import { hashToken } from "../tokens";
import { ListUsersUseCase } from "./list-users.use-case";
import { UpdateUserUseCase } from "./update-user.use-case";
import { DeleteUserUseCase } from "./delete-user.use-case";
import { CreateResetLinkUseCase } from "./create-reset-link.use-case";
import { INVITE_TTL_MS, InvitesUseCase } from "./invites.use-case";
import { InstanceSettingsUseCase } from "./instance-settings.use-case";

const created = new Date("2026-12-01T10:00:00Z");
const row = (id: string, disabledAt: Date | null = null) => ({
  id,
  email: `${id}@home.test`,
  displayName: id,
  role: UserRole.MEMBER,
  disabledAt,
  createdAt: created,
});
const entity = (id: string) =>
  new UserEntity({
    id,
    email: `${id}@home.test`,
    passwordHash: "h",
    role: UserRole.MEMBER,
    disabledAt: null,
    createdAt: created,
  });

function makeUsers() {
  return {
    findById: jest.fn().mockResolvedValue(entity("bia")),
    list: jest.fn().mockResolvedValue([row("ana"), row("bia")]),
    setRole: jest.fn().mockResolvedValue(undefined),
    setDisabledAt: jest.fn().mockResolvedValue(undefined),
  };
}

describe("ListUsersUseCase", () => {
  it("lists users with ISO dates", async () => {
    const users = makeUsers();
    users.list.mockResolvedValue([row("ana", created)]);
    const result = await new ListUsersUseCase(users as any).execute();
    expect(result).toEqual([
      {
        id: "ana",
        email: "ana@home.test",
        displayName: "ana",
        role: UserRole.MEMBER,
        disabledAt: created.toISOString(),
        createdAt: created.toISOString(),
      },
    ]);
  });
});

describe("UpdateUserUseCase", () => {
  let users: ReturnType<typeof makeUsers>;
  let refreshTokens: { revokeAllForUser: jest.Mock };
  let activeUsers: { forget: jest.Mock };
  let useCase: UpdateUserUseCase;

  beforeEach(() => {
    users = makeUsers();
    refreshTokens = { revokeAllForUser: jest.fn().mockResolvedValue(undefined) };
    activeUsers = { forget: jest.fn() };
    useCase = new UpdateUserUseCase(
      users as any,
      refreshTokens as any,
      { run: jest.fn((work: () => Promise<unknown>) => work()) } as any,
      activeUsers as unknown as ActiveUsers,
    );
  });

  it("refuses to change the admin's own account", async () => {
    await expect(useCase.execute("ana", "ana", { role: UserRole.MEMBER })).rejects.toThrow(
      BadRequestException,
    );
    expect(users.setRole).not.toHaveBeenCalled();
  });

  it("answers 404 for an unknown user", async () => {
    users.findById.mockResolvedValue(null);
    await expect(useCase.execute("ana", "ghost", { disabled: true })).rejects.toThrow(
      NotFoundException,
    );
  });

  it("changes the role and forgets the cached one", async () => {
    const result = await useCase.execute("ana", "bia", { role: UserRole.ADMIN });
    expect(users.setRole).toHaveBeenCalledWith("bia", UserRole.ADMIN);
    expect(users.setDisabledAt).not.toHaveBeenCalled();
    expect(activeUsers.forget).toHaveBeenCalledWith("bia");
    expect(result.id).toBe("bia");
  });

  it("disables the account and signs it out everywhere", async () => {
    await useCase.execute("ana", "bia", { disabled: true });
    expect(users.setDisabledAt).toHaveBeenCalledWith("bia", expect.any(Date));
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith("bia", expect.any(Date));
  });

  it("enables the account without touching sessions", async () => {
    await useCase.execute("ana", "bia", { disabled: false });
    expect(users.setDisabledAt).toHaveBeenCalledWith("bia", null);
    expect(refreshTokens.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("answers 404 when the user vanished during the change", async () => {
    users.list.mockResolvedValue([row("ana")]);
    await expect(useCase.execute("ana", "bia", { role: UserRole.ADMIN })).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe("DeleteUserUseCase", () => {
  it("deletes another user through the account deletion", async () => {
    const users = makeUsers();
    const deleteAccount = { execute: jest.fn().mockResolvedValue(undefined) };
    await new DeleteUserUseCase(
      users as any,
      deleteAccount as unknown as DeleteAccountUseCase,
    ).execute("ana", "bia");
    expect(deleteAccount.execute).toHaveBeenCalledWith("bia");
  });

  it("refuses the admin's own account and unknown users", async () => {
    const users = makeUsers();
    const deleteAccount = { execute: jest.fn() };
    const useCase = new DeleteUserUseCase(
      users as any,
      deleteAccount as unknown as DeleteAccountUseCase,
    );
    await expect(useCase.execute("ana", "ana")).rejects.toThrow(BadRequestException);
    users.findById.mockResolvedValue(null);
    await expect(useCase.execute("ana", "ghost")).rejects.toThrow(NotFoundException);
    expect(deleteAccount.execute).not.toHaveBeenCalled();
  });
});

describe("CreateResetLinkUseCase", () => {
  it("makes a 24-hour link for an existing user", async () => {
    const users = makeUsers();
    const links = { create: jest.fn().mockResolvedValue({ url: "u", expiresAt: "e" }) };
    const result = await new CreateResetLinkUseCase(
      users as any,
      links as unknown as ResetLinks,
    ).execute("bia");
    expect(links.create).toHaveBeenCalledWith("bia", ADMIN_RESET_TTL_MS);
    expect(result).toEqual({ url: "u", expiresAt: "e" });
  });

  it("answers 404 for an unknown user", async () => {
    const users = makeUsers();
    users.findById.mockResolvedValue(null);
    const links = { create: jest.fn() };
    await expect(
      new CreateResetLinkUseCase(users as any, links as unknown as ResetLinks).execute("x"),
    ).rejects.toThrow(NotFoundException);
  });
});

describe("InvitesUseCase", () => {
  const invite = {
    id: "inv-1",
    email: null,
    role: UserRole.MEMBER,
    expiresAt: created,
    usedAt: null,
    createdAt: created,
  };
  const config = { appUrl: "https://money.home.test" } as unknown as AuthConfig;

  it("creates an invite that stores only the token's hash", async () => {
    const invites = { create: jest.fn().mockResolvedValue(invite) };
    const before = Date.now();
    const result = await new InvitesUseCase(invites as any, config).create("ana", {
      role: UserRole.MEMBER,
    });
    const token = result.url.split("/invite/")[1]!;
    const data = invites.create.mock.calls[0][0];
    expect(data).toMatchObject({ email: null, role: UserRole.MEMBER, createdById: "ana" });
    expect(data.tokenHash).toBe(hashToken(token));
    expect(data.expiresAt.getTime()).toBeGreaterThanOrEqual(before + INVITE_TTL_MS);
    expect(result.url).toMatch(/^https:\/\/money\.home\.test\/invite\//);
  });

  it("keeps the email lock", async () => {
    const invites = { create: jest.fn().mockResolvedValue({ ...invite, email: "bia@home.test" }) };
    const result = await new InvitesUseCase(invites as any, config).create("ana", {
      email: "bia@home.test",
      role: UserRole.ADMIN,
    });
    expect(invites.create.mock.calls[0][0]).toMatchObject({
      email: "bia@home.test",
      role: UserRole.ADMIN,
    });
    expect(result.email).toBe("bia@home.test");
  });

  it("lists pending invites and deletes one, 404 when it is gone", async () => {
    const invites = {
      listPending: jest.fn().mockResolvedValue([invite]),
      delete: jest.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false),
    };
    const useCase = new InvitesUseCase(invites as any, config);
    expect(await useCase.list()).toEqual([
      {
        id: "inv-1",
        email: null,
        role: UserRole.MEMBER,
        expiresAt: created.toISOString(),
        createdAt: created.toISOString(),
      },
    ]);
    await useCase.delete("inv-1");
    await expect(useCase.delete("inv-1")).rejects.toThrow(NotFoundException);
  });
});

describe("InstanceSettingsUseCase", () => {
  it("reads and saves the sign-up mode", async () => {
    const settings = {
      get: jest.fn().mockResolvedValue({ signupMode: SignupMode.INVITE_ONLY }),
      setSignupMode: jest.fn().mockResolvedValue({ signupMode: SignupMode.OPEN }),
    };
    const useCase = new InstanceSettingsUseCase(settings);
    expect(await useCase.get()).toEqual({ signupMode: SignupMode.INVITE_ONLY });
    expect(await useCase.update({ signupMode: SignupMode.OPEN })).toEqual({
      signupMode: SignupMode.OPEN,
    });
    expect(settings.setSignupMode).toHaveBeenCalledWith(SignupMode.OPEN);
  });
});
