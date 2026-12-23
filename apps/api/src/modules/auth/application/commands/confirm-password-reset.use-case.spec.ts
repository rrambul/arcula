import { BadRequestException } from "@nestjs/common";
import { hashToken } from "../tokens";
import type { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import { ConfirmPasswordResetUseCase } from "./confirm-password-reset.use-case";

describe("ConfirmPasswordResetUseCase", () => {
  let users: { updatePasswordHash: jest.Mock; invalidateAccessTokens: jest.Mock };
  let refreshTokens: { lockUserFamilies: jest.Mock; revokeAllForUser: jest.Mock };
  let resetTokens: { consume: jest.Mock; isUsable: jest.Mock; revokeAllForUser: jest.Mock };
  let activeUsers: { forget: jest.Mock };
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let uow: { run: jest.Mock };
  let useCase: ConfirmPasswordResetUseCase;

  const input = { token: "raw-token", password: "new-password" };

  beforeEach(() => {
    users = { updatePasswordHash: jest.fn(), invalidateAccessTokens: jest.fn() };
    refreshTokens = { lockUserFamilies: jest.fn(), revokeAllForUser: jest.fn() };
    resetTokens = {
      consume: jest.fn().mockResolvedValue("user-1"),
      isUsable: jest.fn().mockResolvedValue(true),
      revokeAllForUser: jest.fn(),
    };
    activeUsers = { forget: jest.fn() };
    hasher = { hash: jest.fn().mockResolvedValue("new-hash"), verify: jest.fn() };
    uow = { run: jest.fn((work: () => Promise<unknown>) => work()) };
    useCase = new ConfirmPasswordResetUseCase(
      users as any,
      refreshTokens as any,
      resetTokens as any,
      hasher,
      uow,
      activeUsers as unknown as ActiveUsers,
    );
  });

  it("consumes the link, sets the password and signs out everywhere, in one unit of work", async () => {
    await useCase.execute(input);

    expect(resetTokens.consume).toHaveBeenCalledWith(hashToken("raw-token"), expect.any(Date));
    expect(users.updatePasswordHash).toHaveBeenCalledWith("user-1", "new-hash");
    const now = resetTokens.consume.mock.calls[0][1];
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith("user-1", now);
    expect(uow.run).toHaveBeenCalledTimes(1);
  });

  it("locks every session of the user before it writes the password and revokes them", async () => {
    await useCase.execute(input);

    expect(refreshTokens.lockUserFamilies).toHaveBeenCalledWith("user-1");
    const lockedAt = refreshTokens.lockUserFamilies.mock.invocationCallOrder[0]!;
    expect(resetTokens.consume.mock.invocationCallOrder[0]).toBeLessThan(lockedAt);
    expect(users.updatePasswordHash.mock.invocationCallOrder[0]).toBeGreaterThan(lockedAt);
    expect(refreshTokens.revokeAllForUser.mock.invocationCallOrder[0]).toBeGreaterThan(lockedAt);
  });

  it("kills the user's other reset links and access tokens inside the unit of work", async () => {
    let inside = false;
    const seen: string[] = [];
    uow.run.mockImplementation(async (work: () => Promise<unknown>) => {
      inside = true;
      const result = await work();
      inside = false;
      return result;
    });
    resetTokens.revokeAllForUser.mockImplementation(() => seen.push(`reset:${inside}`));
    users.invalidateAccessTokens.mockImplementation(() => seen.push(`access:${inside}`));
    activeUsers.forget.mockImplementation(() => seen.push(`forget:${inside}`));

    await useCase.execute(input);

    const now = resetTokens.consume.mock.calls[0][1];
    expect(resetTokens.revokeAllForUser).toHaveBeenCalledWith("user-1", now);
    expect(users.invalidateAccessTokens).toHaveBeenCalledWith("user-1", now);
    expect(activeUsers.forget).toHaveBeenCalledWith("user-1");
    // The cache is dropped after the commit, so no request reads the old cut-off again.
    expect(seen).toEqual(["reset:true", "access:true", "forget:false"]);
  });

  it("answers 400 for a link that is not usable, before hashing or writing", async () => {
    resetTokens.isUsable.mockResolvedValue(false);
    await expect(useCase.execute(input)).rejects.toThrow(BadRequestException);
    expect(resetTokens.isUsable).toHaveBeenCalledWith(hashToken("raw-token"), expect.any(Date));
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(uow.run).not.toHaveBeenCalled();
    expect(activeUsers.forget).not.toHaveBeenCalled();
  });

  it("hashes the password before opening the unit of work", async () => {
    await useCase.execute(input);
    expect(hasher.hash.mock.invocationCallOrder[0]).toBeLessThan(
      uow.run.mock.invocationCallOrder[0]!,
    );
  });

  it("answers 400 when the link was used between the check and the unit of work", async () => {
    resetTokens.consume.mockResolvedValue(null);
    await expect(useCase.execute(input)).rejects.toThrow(BadRequestException);
    expect(users.updatePasswordHash).not.toHaveBeenCalled();
    expect(refreshTokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(resetTokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(users.invalidateAccessTokens).not.toHaveBeenCalled();
    expect(activeUsers.forget).not.toHaveBeenCalled();
  });
});
