import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import { hashToken } from "../tokens";
import type { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import { ChangePasswordUseCase } from "./change-password.use-case";

describe("ChangePasswordUseCase", () => {
  let users: {
    findById: jest.Mock;
    updatePasswordHash: jest.Mock;
    invalidateAccessTokens: jest.Mock;
  };
  let resetTokens: { revokeAllForUser: jest.Mock };
  let activeUsers: { forget: jest.Mock };
  let refreshTokens: {
    findByHash: jest.Mock;
    lockUserFamilies: jest.Mock;
    revokeAllForUser: jest.Mock;
  };
  let uow: { run: jest.Mock };
  let inside: boolean;
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let useCase: ChangePasswordUseCase;

  const input = { currentPassword: "old-password", newPassword: "new-password" };
  const user = new UserEntity({
    id: "user-1",
    email: "ana@example.com",
    passwordHash: "old-hash",
    role: UserRole.MEMBER,
    disabledAt: null,
    createdAt: new Date(),
  });

  beforeEach(() => {
    users = {
      findById: jest.fn().mockResolvedValue(user),
      updatePasswordHash: jest.fn(),
      invalidateAccessTokens: jest.fn().mockResolvedValue(undefined),
    };
    resetTokens = { revokeAllForUser: jest.fn().mockResolvedValue(undefined) };
    activeUsers = { forget: jest.fn() };
    refreshTokens = {
      findByHash: jest.fn().mockResolvedValue({ userId: "user-1", familyId: "fam-1" }),
      lockUserFamilies: jest.fn().mockResolvedValue(undefined),
      revokeAllForUser: jest.fn(),
    };
    inside = false;
    uow = {
      run: jest.fn(async (work: () => Promise<unknown>) => {
        inside = true;
        try {
          return await work();
        } finally {
          inside = false;
        }
      }),
    };
    hasher = {
      hash: jest.fn().mockResolvedValue("new-hash"),
      verify: jest.fn().mockResolvedValue(true),
    };
    useCase = new ChangePasswordUseCase(
      users as any,
      refreshTokens as any,
      hasher,
      resetTokens as any,
      uow,
      activeUsers as unknown as ActiveUsers,
    );
  });

  it("sets the new hash and signs out every session but the current one", async () => {
    await useCase.execute("user-1", input, "raw");

    expect(hasher.verify).toHaveBeenCalledWith("old-hash", "old-password");
    expect(hasher.hash).toHaveBeenCalledWith("new-password");
    expect(users.updatePasswordHash).toHaveBeenCalledWith("user-1", "new-hash");
    expect(refreshTokens.findByHash).toHaveBeenCalledWith(hashToken("raw"));
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(
      "user-1",
      expect.any(Date),
      "fam-1",
    );
  });

  it("refuses every access token issued so far, kills pending reset links, then forgets the cache", async () => {
    await useCase.execute("user-1", input, "raw");

    const now = refreshTokens.revokeAllForUser.mock.calls[0][1];
    expect(users.invalidateAccessTokens).toHaveBeenCalledWith("user-1", now);
    expect(resetTokens.revokeAllForUser).toHaveBeenCalledWith("user-1", now);
    expect(activeUsers.forget).toHaveBeenCalledWith("user-1");
    expect(activeUsers.forget.mock.invocationCallOrder[0]).toBeGreaterThan(
      users.invalidateAccessTokens.mock.invocationCallOrder[0]!,
    );
  });

  it("locks the other sessions before it writes, and writes in one unit of work", async () => {
    const seen: string[] = [];
    hasher.hash.mockImplementation(() => {
      seen.push(`hash:${inside}`);
      return Promise.resolve("new-hash");
    });
    refreshTokens.lockUserFamilies.mockImplementation(() => seen.push(`lock:${inside}`));
    users.updatePasswordHash.mockImplementation(() => seen.push(`password:${inside}`));
    refreshTokens.revokeAllForUser.mockImplementation(() => seen.push(`revoke:${inside}`));
    users.invalidateAccessTokens.mockImplementation(() => seen.push(`access:${inside}`));
    resetTokens.revokeAllForUser.mockImplementation(() => seen.push(`links:${inside}`));
    activeUsers.forget.mockImplementation(() => seen.push(`forget:${inside}`));

    await useCase.execute("user-1", input, "raw");

    expect(uow.run).toHaveBeenCalledTimes(1);
    expect(refreshTokens.lockUserFamilies).toHaveBeenCalledWith("user-1", "fam-1");
    // The slow hash runs outside the transaction; the family locks come before
    // the user's row, as in a revocation of one session.
    expect(seen).toEqual([
      "hash:false",
      "lock:true",
      "password:true",
      "revoke:true",
      "access:true",
      "links:true",
      "forget:false",
    ]);
  });

  it("signs out every session without a cookie", async () => {
    await useCase.execute("user-1", input, undefined);
    expect(refreshTokens.findByHash).not.toHaveBeenCalled();
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(
      "user-1",
      expect.any(Date),
      undefined,
    );
  });

  it("keeps no session when the cookie belongs to another user", async () => {
    refreshTokens.findByHash.mockResolvedValue({ userId: "user-2", familyId: "fam-9" });
    await useCase.execute("user-1", input, "raw");
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(
      "user-1",
      expect.any(Date),
      undefined,
    );
  });

  it("keeps no session for an unknown cookie", async () => {
    refreshTokens.findByHash.mockResolvedValue(null);
    await useCase.execute("user-1", input, "raw");
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(
      "user-1",
      expect.any(Date),
      undefined,
    );
  });

  it("answers 403 for a wrong current password and changes nothing", async () => {
    hasher.verify.mockResolvedValue(false);
    await expect(useCase.execute("user-1", input, "raw")).rejects.toThrow(ForbiddenException);
    expect(users.updatePasswordHash).not.toHaveBeenCalled();
    expect(uow.run).not.toHaveBeenCalled();
    expect(refreshTokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(users.invalidateAccessTokens).not.toHaveBeenCalled();
    expect(resetTokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(activeUsers.forget).not.toHaveBeenCalled();
  });

  it("answers 404 for a missing user", async () => {
    users.findById.mockResolvedValue(null);
    await expect(useCase.execute("user-1", input, "raw")).rejects.toThrow(NotFoundException);
    expect(hasher.verify).not.toHaveBeenCalled();
  });
});
