import { BadRequestException } from "@nestjs/common";
import { hashToken } from "../tokens";
import type { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import { ConfirmPasswordResetUseCase } from "./confirm-password-reset.use-case";

describe("ConfirmPasswordResetUseCase", () => {
  let users: { updatePasswordHash: jest.Mock; invalidateAccessTokens: jest.Mock };
  let refreshTokens: { lockUserFamilies: jest.Mock; revokeAllForUser: jest.Mock };
  let resetTokens: { consume: jest.Mock; findUsableUserId: jest.Mock; revokeAllForUser: jest.Mock };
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
      findUsableUserId: jest.fn().mockResolvedValue("user-1"),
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

  it("locks every session of the user before it spends the link and writes the password", async () => {
    await useCase.execute(input);

    expect(refreshTokens.lockUserFamilies).toHaveBeenCalledWith("user-1");
    const lockedAt = refreshTokens.lockUserFamilies.mock.invocationCallOrder[0]!;
    // The user comes from a read of the link, which spends nothing.
    expect(resetTokens.findUsableUserId.mock.invocationCallOrder[0]).toBeLessThan(lockedAt);
    expect(resetTokens.consume.mock.invocationCallOrder[0]).toBeGreaterThan(lockedAt);
    expect(users.updatePasswordHash.mock.invocationCallOrder[0]).toBeGreaterThan(lockedAt);
    expect(refreshTokens.revokeAllForUser.mock.invocationCallOrder[0]).toBeGreaterThan(lockedAt);
  });

  it("takes the cut-off time once the sessions are locked, which can take seconds", async () => {
    // A rotation that won a family's lock first signed its access token before
    // this reset got the lock: the cut-off must come after it to end that token.
    jest.useFakeTimers({ now: new Date("2026-03-01T12:00:00Z") });
    try {
      refreshTokens.lockUserFamilies.mockImplementation(() => {
        jest.setSystemTime(new Date("2026-03-01T12:00:05Z"));
        return Promise.resolve();
      });

      await useCase.execute(input);

      const lockedAt = new Date("2026-03-01T12:00:05Z");
      expect(resetTokens.consume).toHaveBeenCalledWith(hashToken("raw-token"), lockedAt);
      expect(users.invalidateAccessTokens).toHaveBeenCalledWith("user-1", lockedAt);
      expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith("user-1", lockedAt);
    } finally {
      jest.useRealTimers();
    }
  });

  it("answers 400 if the link turns out to belong to another user once spent", async () => {
    resetTokens.consume.mockResolvedValue("user-2");
    await expect(useCase.execute(input)).rejects.toThrow(BadRequestException);
    expect(users.updatePasswordHash).not.toHaveBeenCalled();
    expect(refreshTokens.revokeAllForUser).not.toHaveBeenCalled();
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
    resetTokens.findUsableUserId.mockResolvedValue(null);
    await expect(useCase.execute(input)).rejects.toThrow(BadRequestException);
    expect(resetTokens.findUsableUserId).toHaveBeenCalledWith(
      hashToken("raw-token"),
      expect.any(Date),
    );
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(uow.run).not.toHaveBeenCalled();
    expect(resetTokens.consume).not.toHaveBeenCalled();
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
