import { BadRequestException } from "@nestjs/common";
import type { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import { hashToken } from "../tokens";
import { RevokeOtherSessionsUseCase } from "./revoke-other-sessions.use-case";

describe("RevokeOtherSessionsUseCase", () => {
  let refreshTokens: { findByHash: jest.Mock; revokeAllForUser: jest.Mock };
  let users: { invalidateAccessTokens: jest.Mock };
  let activeUsers: { forget: jest.Mock };
  let useCase: RevokeOtherSessionsUseCase;

  beforeEach(() => {
    refreshTokens = {
      findByHash: jest.fn().mockResolvedValue({ userId: "user-1", familyId: "fam-here" }),
      revokeAllForUser: jest.fn().mockResolvedValue(undefined),
    };
    users = { invalidateAccessTokens: jest.fn().mockResolvedValue(undefined) };
    activeUsers = { forget: jest.fn() };
    useCase = new RevokeOtherSessionsUseCase(
      refreshTokens as any,
      users as any,
      activeUsers as unknown as ActiveUsers,
    );
  });

  it("revokes every session of the user but the one of this request's cookie", async () => {
    await expect(useCase.execute("user-1", "raw-token")).resolves.toBeUndefined();
    expect(refreshTokens.findByHash).toHaveBeenCalledWith(hashToken("raw-token"));
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(
      "user-1",
      expect.any(Date),
      "fam-here",
    );
  });

  it("refuses the access tokens issued so far, then forgets the cached cut-off", async () => {
    await useCase.execute("user-1", "raw-token");
    const now = refreshTokens.revokeAllForUser.mock.calls[0][1];
    expect(users.invalidateAccessTokens).toHaveBeenCalledWith("user-1", now);
    expect(activeUsers.forget).toHaveBeenCalledWith("user-1");
    expect(activeUsers.forget.mock.invocationCallOrder[0]).toBeGreaterThan(
      users.invalidateAccessTokens.mock.invocationCallOrder[0]!,
    );
  });

  it.each([
    ["no cookie", undefined, null],
    ["an unknown cookie", "raw-token", null],
    ["another user's cookie", "raw-token", { userId: "user-2", familyId: "fam-x" }],
  ])("revokes nothing with %s (400)", async (_case, cookie, record) => {
    refreshTokens.findByHash.mockResolvedValue(record);
    await expect(useCase.execute("user-1", cookie)).rejects.toThrow(BadRequestException);
    expect(refreshTokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(users.invalidateAccessTokens).not.toHaveBeenCalled();
    expect(activeUsers.forget).not.toHaveBeenCalled();
  });
});
