import { BadRequestException, ForbiddenException, Logger, NotFoundException } from "@nestjs/common";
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
const entity = (id: string, role = UserRole.MEMBER, disabledAt: Date | null = null) =>
  new UserEntity({
    id,
    email: `${id}@home.test`,
    passwordHash: "h",
    role,
    disabledAt,
    createdAt: created,
  });

function makeUsers() {
  return {
    findById: jest.fn().mockResolvedValue(entity("bia")),
    list: jest.fn().mockResolvedValue([row("ana"), row("bia")]),
    setRole: jest.fn().mockResolvedValue(undefined),
    setDisabledAt: jest.fn().mockResolvedValue(undefined),
    lockAdministration: jest.fn().mockResolvedValue(undefined),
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
  let refreshTokens: { lockUserFamilies: jest.Mock; revokeAllForUser: jest.Mock };
  let resetTokens: { revokeAllForUser: jest.Mock };
  let invites: { deletePendingCreatedBy: jest.Mock };
  let uow: { run: jest.Mock };
  let activeUsers: { forget: jest.Mock };
  let useCase: UpdateUserUseCase;
  let order: string[];

  /** The actor "ana" is an enabled admin and the target "bia" a member, unless a test says otherwise. */
  const usersById = (byId: Record<string, UserEntity | null>) =>
    users.findById.mockImplementation((id: string) => {
      order.push(`findById:${id}`);
      return Promise.resolve(id in byId ? byId[id] : null);
    });

  beforeEach(() => {
    order = [];
    users = makeUsers();
    usersById({ ana: entity("ana", UserRole.ADMIN), bia: entity("bia") });
    users.lockAdministration.mockImplementation(() => {
      order.push("lock");
      return Promise.resolve();
    });
    refreshTokens = {
      lockUserFamilies: jest.fn().mockResolvedValue(undefined),
      revokeAllForUser: jest.fn().mockResolvedValue(undefined),
    };
    resetTokens = { revokeAllForUser: jest.fn().mockResolvedValue(undefined) };
    invites = { deletePendingCreatedBy: jest.fn().mockResolvedValue(undefined) };
    uow = {
      run: jest.fn(async (work: () => Promise<unknown>) => {
        order.push("run:start");
        const result = await work();
        order.push("run:end");
        return result;
      }),
    };
    activeUsers = { forget: jest.fn() };
    useCase = new UpdateUserUseCase(
      users as any,
      refreshTokens as any,
      uow,
      activeUsers as unknown as ActiveUsers,
      invites as any,
      resetTokens as any,
    );
  });

  it("refuses to change the admin's own account", async () => {
    await expect(useCase.execute("ana", "ana", { role: UserRole.MEMBER })).rejects.toThrow(
      BadRequestException,
    );
    expect(users.setRole).not.toHaveBeenCalled();
    expect(uow.run).not.toHaveBeenCalled();
  });

  it("takes the administration lock first, then checks the actor and the target", async () => {
    await useCase.execute("ana", "bia", { role: UserRole.ADMIN });
    expect(order.slice(0, 4)).toEqual(["run:start", "lock", "findById:ana", "findById:bia"]);
  });

  it("answers 404 for an unknown user", async () => {
    usersById({ ana: entity("ana", UserRole.ADMIN) });
    await expect(useCase.execute("ana", "ghost", { disabled: true })).rejects.toThrow(
      NotFoundException,
    );
    expect(users.setDisabledAt).not.toHaveBeenCalled();
    expect(refreshTokens.revokeAllForUser).not.toHaveBeenCalled();
  });

  it.each([
    ["was demoted", entity("ana", UserRole.MEMBER)],
    ["was disabled", entity("ana", UserRole.ADMIN, created)],
    ["was deleted", null],
  ])("answers 403 when the actor %s before their turn", async (_why, actor) => {
    usersById({ ana: actor, bia: entity("bia", UserRole.ADMIN) });
    await expect(useCase.execute("ana", "bia", { role: UserRole.MEMBER })).rejects.toThrow(
      ForbiddenException,
    );
    expect(users.setRole).not.toHaveBeenCalled();
    expect(invites.deletePendingCreatedBy).not.toHaveBeenCalled();
    expect(activeUsers.forget).not.toHaveBeenCalled();
  });

  it("changes the role and forgets the cached one", async () => {
    const result = await useCase.execute("ana", "bia", { role: UserRole.ADMIN });
    expect(users.setRole).toHaveBeenCalledWith("bia", UserRole.ADMIN);
    expect(users.setDisabledAt).not.toHaveBeenCalled();
    expect(invites.deletePendingCreatedBy).not.toHaveBeenCalled();
    expect(activeUsers.forget).toHaveBeenCalledWith("bia");
    expect(result.id).toBe("bia");
  });

  it("deletes the pending invites of an admin it demotes", async () => {
    usersById({ ana: entity("ana", UserRole.ADMIN), bia: entity("bia", UserRole.ADMIN) });
    await useCase.execute("ana", "bia", { role: UserRole.MEMBER });
    expect(users.setRole).toHaveBeenCalledWith("bia", UserRole.MEMBER);
    expect(invites.deletePendingCreatedBy).toHaveBeenCalledWith("bia");
    expect(order.indexOf("run:end")).toBe(order.length - 1);
  });

  it("disables the account, signs it out everywhere, kills its reset links and invites", async () => {
    await useCase.execute("ana", "bia", { disabled: true });
    expect(users.setDisabledAt).toHaveBeenCalledWith("bia", expect.any(Date));
    const at = users.setDisabledAt.mock.calls[0][1];
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith("bia", at);
    expect(resetTokens.revokeAllForUser).toHaveBeenCalledWith("bia", at);
    expect(invites.deletePendingCreatedBy).toHaveBeenCalledWith("bia");
  });

  it("locks the user's sessions before it disables the account and revokes them", async () => {
    await useCase.execute("ana", "bia", { role: UserRole.MEMBER, disabled: true });
    expect(refreshTokens.lockUserFamilies).toHaveBeenCalledWith("bia");
    const lockedAt = refreshTokens.lockUserFamilies.mock.invocationCallOrder[0]!;
    expect(users.setRole.mock.invocationCallOrder[0]).toBeGreaterThan(lockedAt);
    expect(users.setDisabledAt.mock.invocationCallOrder[0]).toBeGreaterThan(lockedAt);
    expect(refreshTokens.revokeAllForUser.mock.invocationCallOrder[0]).toBeGreaterThan(lockedAt);
  });

  it("enables the account without touching sessions, reset links or invites", async () => {
    await useCase.execute("ana", "bia", { disabled: false });
    expect(refreshTokens.lockUserFamilies).not.toHaveBeenCalled();
    expect(users.setDisabledAt).toHaveBeenCalledWith("bia", null);
    expect(refreshTokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(resetTokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(invites.deletePendingCreatedBy).not.toHaveBeenCalled();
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
  afterEach(() => jest.restoreAllMocks());

  it("makes a 24-hour link for an existing user and logs who made it", async () => {
    const log = jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    const users = makeUsers();
    const link = { url: "https://money.home.test/update-password?token=secret", expiresAt: "e" };
    const links = { create: jest.fn().mockResolvedValue(link) };
    const result = await new CreateResetLinkUseCase(
      users as any,
      links as unknown as ResetLinks,
    ).execute("ana", "bia");
    expect(links.create).toHaveBeenCalledWith("bia", ADMIN_RESET_TTL_MS);
    expect(result).toEqual(link);
    expect(log).toHaveBeenCalledWith("Admin ana made a password reset link for user bia");
    // The link itself lets its holder in: it never goes to the log.
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });

  it("answers 404 for an unknown user", async () => {
    const users = makeUsers();
    users.findById.mockResolvedValue(null);
    const links = { create: jest.fn() };
    await expect(
      new CreateResetLinkUseCase(users as any, links as unknown as ResetLinks).execute("ana", "x"),
    ).rejects.toThrow(NotFoundException);
    expect(links.create).not.toHaveBeenCalled();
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
