import { NotFoundException } from "@nestjs/common";
import type { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import { RevokeSessionUseCase } from "./revoke-session.use-case";

describe("RevokeSessionUseCase", () => {
  let refreshTokens: { lockFamily: jest.Mock; revokeUserFamily: jest.Mock };
  let users: { invalidateAccessTokens: jest.Mock };
  let activeUsers: { forget: jest.Mock };
  let uow: { run: jest.Mock };
  let inside: boolean;
  let useCase: RevokeSessionUseCase;

  beforeEach(() => {
    refreshTokens = {
      lockFamily: jest.fn().mockResolvedValue(undefined),
      revokeUserFamily: jest.fn().mockResolvedValue(true),
    };
    users = { invalidateAccessTokens: jest.fn().mockResolvedValue(undefined) };
    activeUsers = { forget: jest.fn() };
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
    useCase = new RevokeSessionUseCase(
      refreshTokens as any,
      users as any,
      uow,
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

  it("revokes under the session family's lock, in one unit of work", async () => {
    const seen: string[] = [];
    refreshTokens.lockFamily.mockImplementation(() => seen.push(`lock:${inside}`));
    refreshTokens.revokeUserFamily.mockImplementation(() => {
      seen.push(`revoke:${inside}`);
      return Promise.resolve(true);
    });
    users.invalidateAccessTokens.mockImplementation(() => seen.push(`access:${inside}`));
    activeUsers.forget.mockImplementation(() => seen.push(`forget:${inside}`));

    await useCase.execute("user-1", "fam-1");

    expect(uow.run).toHaveBeenCalledTimes(1);
    expect(refreshTokens.lockFamily).toHaveBeenCalledWith("fam-1");
    // The lock first: a rotation in flight stores its token before the revoke reads.
    expect(seen).toEqual(["lock:true", "revoke:true", "access:true", "forget:false"]);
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

  it("locks and revokes the lowercase id when the URL spells it in upper case", async () => {
    // Rotations lock the id as Postgres returns it (lowercase); the advisory
    // key hashes the text, so another spelling would take another lock.
    await useCase.execute("user-1", "6F9619FF-8B86-D011-B42D-00C04FC964FF");
    const id = "6f9619ff-8b86-d011-b42d-00c04fc964ff";
    expect(refreshTokens.lockFamily).toHaveBeenCalledWith(id);
    expect(refreshTokens.revokeUserFamily).toHaveBeenCalledWith("user-1", id, expect.any(Date));
  });

  it("answers 404 when the user has no such active session, and touches no token", async () => {
    refreshTokens.revokeUserFamily.mockResolvedValue(false);
    await expect(useCase.execute("user-1", "fam-x")).rejects.toThrow(NotFoundException);
    expect(users.invalidateAccessTokens).not.toHaveBeenCalled();
    expect(activeUsers.forget).not.toHaveBeenCalled();
  });
});
