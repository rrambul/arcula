import { NotFoundException } from "@nestjs/common";
import type { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import { RevokeSessionUseCase } from "./revoke-session.use-case";

describe("RevokeSessionUseCase", () => {
  let refreshTokens: { revokeUserFamily: jest.Mock };
  let users: { invalidateAccessTokens: jest.Mock };
  let activeUsers: { forget: jest.Mock };
  let useCase: RevokeSessionUseCase;

  beforeEach(() => {
    refreshTokens = { revokeUserFamily: jest.fn().mockResolvedValue(true) };
    users = { invalidateAccessTokens: jest.fn().mockResolvedValue(undefined) };
    activeUsers = { forget: jest.fn() };
    useCase = new RevokeSessionUseCase(
      refreshTokens as any,
      users as any,
      activeUsers as unknown as ActiveUsers,
    );
  });

  it("revokes the user's session", async () => {
    await expect(useCase.execute("user-1", "fam-1")).resolves.toBeUndefined();
    expect(refreshTokens.revokeUserFamily).toHaveBeenCalledWith(
      "user-1",
      "fam-1",
      expect.any(Date),
    );
  });

  it("refuses the user's access tokens issued so far, then forgets the cached cut-off", async () => {
    await useCase.execute("user-1", "fam-1");
    const now = refreshTokens.revokeUserFamily.mock.calls[0][2];
    expect(users.invalidateAccessTokens).toHaveBeenCalledWith("user-1", now);
    expect(activeUsers.forget).toHaveBeenCalledWith("user-1");
    expect(activeUsers.forget.mock.invocationCallOrder[0]).toBeGreaterThan(
      users.invalidateAccessTokens.mock.invocationCallOrder[0]!,
    );
  });

  it("answers 404 when the user has no such active session, and touches no token", async () => {
    refreshTokens.revokeUserFamily.mockResolvedValue(false);
    await expect(useCase.execute("user-1", "fam-x")).rejects.toThrow(NotFoundException);
    expect(users.invalidateAccessTokens).not.toHaveBeenCalled();
    expect(activeUsers.forget).not.toHaveBeenCalled();
  });
});
