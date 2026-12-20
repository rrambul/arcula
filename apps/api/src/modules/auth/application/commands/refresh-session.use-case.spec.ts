import { Logger, UnauthorizedException } from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import type { SessionIssuer } from "../session-issuer";
import { hashToken } from "../tokens";
import {
  REUSE_GRACE_MS,
  RefreshRaceException,
  RefreshSessionUseCase,
} from "./refresh-session.use-case";

describe("RefreshSessionUseCase", () => {
  let refreshTokens: {
    findByHash: jest.Mock;
    revokeFamily: jest.Mock;
    revokeIfActive: jest.Mock;
    lockFamily: jest.Mock;
  };
  let uow: { run: jest.Mock };
  let inside: boolean;
  let users: { findById: jest.Mock };
  let sessions: { issue: jest.Mock };
  let useCase: RefreshSessionUseCase;

  const now = new Date("2026-03-01T12:00:00Z");
  const issued = { session: { accessToken: "a" }, refreshToken: "r2", refreshExpiresAt: now };
  const token = (overrides: Record<string, unknown> = {}) => ({
    id: "rt-1",
    userId: "user-1",
    familyId: "fam-1",
    expiresAt: new Date("2026-03-31T12:00:00Z"),
    revokedAt: null,
    userAgent: null,
    createdAt: now,
    ...overrides,
  });
  const makeUser = (disabledAt: Date | null = null) =>
    new UserEntity({
      id: "user-1",
      email: "ana@example.com",
      passwordHash: "hash",
      role: UserRole.MEMBER,
      disabledAt,
      createdAt: now,
    });

  beforeEach(() => {
    jest.useFakeTimers({ now });
    jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    refreshTokens = {
      findByHash: jest.fn().mockResolvedValue(token()),
      revokeFamily: jest.fn(),
      revokeIfActive: jest.fn().mockResolvedValue(true),
      lockFamily: jest.fn().mockResolvedValue(undefined),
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
    users = { findById: jest.fn().mockResolvedValue(makeUser()) };
    sessions = { issue: jest.fn().mockResolvedValue(issued) };
    useCase = new RefreshSessionUseCase(
      refreshTokens as any,
      users as any,
      sessions as unknown as SessionIssuer,
      uow,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const expectSignedOut = (promise: Promise<unknown>) =>
    expect(promise).rejects.toThrow(
      new UnauthorizedException("Your session has ended. Sign in again."),
    );

  it("rotates the token and issues the next one in the same family", async () => {
    await expect(useCase.execute("raw", "Firefox")).resolves.toBe(issued);
    expect(refreshTokens.findByHash).toHaveBeenCalledWith(hashToken("raw"));
    expect(users.findById).toHaveBeenCalledWith("user-1");
    expect(refreshTokens.revokeIfActive).toHaveBeenCalledWith("rt-1", now);
    expect(sessions.issue).toHaveBeenCalledWith(
      expect.objectContaining({ id: "user-1" }),
      "Firefox",
      "fam-1",
    );
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
  });

  it("rotates under the family's lock, inside one unit of work", async () => {
    const seen: string[] = [];
    refreshTokens.lockFamily.mockImplementation(() => seen.push(`lock:${inside}`));
    refreshTokens.revokeIfActive.mockImplementation(() => {
      seen.push(`revoke:${inside}`);
      return Promise.resolve(true);
    });
    sessions.issue.mockImplementation(() => {
      seen.push(`issue:${inside}`);
      return Promise.resolve(issued);
    });

    await useCase.execute("raw", null);

    expect(uow.run).toHaveBeenCalledTimes(1);
    expect(refreshTokens.lockFamily).toHaveBeenCalledWith("fam-1");
    expect(seen).toEqual(["lock:true", "revoke:true", "issue:true"]);
  });

  it("answers 401 without a cookie", async () => {
    await expectSignedOut(useCase.execute(undefined, null));
    expect(refreshTokens.findByHash).not.toHaveBeenCalled();
  });

  it("answers 401 for an unknown token", async () => {
    refreshTokens.findByHash.mockResolvedValue(null);
    await expectSignedOut(useCase.execute("raw", null));
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("refuses a token revoked within the grace period without revoking the family", async () => {
    refreshTokens.findByHash.mockResolvedValue(
      token({ revokedAt: new Date(now.getTime() - REUSE_GRACE_MS) }),
    );
    await expect(useCase.execute("raw", null)).rejects.toBeInstanceOf(RefreshRaceException);
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("revokes the whole family when a token is reused after the grace period", async () => {
    refreshTokens.findByHash.mockResolvedValue(
      token({ revokedAt: new Date(now.getTime() - REUSE_GRACE_MS - 1) }),
    );
    await expectSignedOut(useCase.execute("raw", null));
    expect(refreshTokens.revokeFamily).toHaveBeenCalledWith("fam-1", now);
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      "Refresh token reused; signing out session family fam-1",
    );
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("answers 401 for an expired token", async () => {
    refreshTokens.findByHash.mockResolvedValue(token({ expiresAt: now }));
    await expectSignedOut(useCase.execute("raw", null));
    expect(users.findById).not.toHaveBeenCalled();
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
  });

  it("revokes the family when the user is gone", async () => {
    users.findById.mockResolvedValue(null);
    await expectSignedOut(useCase.execute("raw", null));
    expect(refreshTokens.revokeFamily).toHaveBeenCalledWith("fam-1", now);
    expect(refreshTokens.revokeIfActive).not.toHaveBeenCalled();
  });

  it("revokes the family when the user is disabled", async () => {
    users.findById.mockResolvedValue(makeUser(now));
    await expectSignedOut(useCase.execute("raw", null));
    expect(refreshTokens.revokeFamily).toHaveBeenCalledWith("fam-1", now);
  });

  it("answers 401 to the request that lost a rotation race", async () => {
    refreshTokens.revokeIfActive.mockResolvedValue(false);
    await expect(useCase.execute("raw", null)).rejects.toBeInstanceOf(RefreshRaceException);
    // The loser waited on the lock first, then found the token already rotated.
    expect(refreshTokens.lockFamily.mock.invocationCallOrder[0]).toBeLessThan(
      refreshTokens.revokeIfActive.mock.invocationCallOrder[0]!,
    );
    expect(sessions.issue).not.toHaveBeenCalled();
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
  });

  it("takes no lock when it refuses the token before rotating", async () => {
    refreshTokens.findByHash.mockResolvedValue(token({ expiresAt: now }));
    await expectSignedOut(useCase.execute("raw", null));
    expect(uow.run).not.toHaveBeenCalled();
    expect(refreshTokens.lockFamily).not.toHaveBeenCalled();
  });
});
