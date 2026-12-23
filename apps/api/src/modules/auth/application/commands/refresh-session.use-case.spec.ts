import { Logger } from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import type { SessionIssuer } from "../session-issuer";
import { hashToken } from "../tokens";
import { ServerBusyException } from "../../../../infrastructure/filters/server-busy.exception";
import {
  REFRESH_DEADLINE_MS,
  REUSE_GRACE_MS,
  RefreshRaceException,
  RefreshSessionUseCase,
  SessionEndedException,
} from "./refresh-session.use-case";

describe("RefreshSessionUseCase", () => {
  let refreshTokens: {
    findByHash: jest.Mock;
    revokeFamily: jest.Mock;
    revokeIfActive: jest.Mock;
    lockFamily: jest.Mock;
    hasActiveToken: jest.Mock;
  };
  let uow: { run: jest.Mock };
  let inside: boolean;
  let users: { findById: jest.Mock };
  let sessions: { prepare: jest.Mock; store: jest.Mock; issued: jest.Mock };
  let useCase: RefreshSessionUseCase;

  const now = new Date("2026-03-01T12:00:00Z");
  const prepared = { refreshToken: "r2", accessToken: "a" };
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
      hasActiveToken: jest.fn().mockResolvedValue(true),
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
    sessions = {
      prepare: jest.fn().mockReturnValue(prepared),
      store: jest.fn().mockResolvedValue(undefined),
      issued: jest.fn().mockReturnValue(issued),
    };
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

  const expectSignedOut = async (promise: Promise<unknown>) => {
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SessionEndedException);
    expect(error).toMatchObject({ message: "Your session has ended. Sign in again." });
    expect((error as SessionEndedException).getStatus()).toBe(401);
    expect((error as SessionEndedException).getResponse()).toMatchObject({ code: "SIGNED_OUT" });
  };

  it("rotates the token and issues the next one in the same family", async () => {
    await expect(useCase.execute("raw", "Firefox")).resolves.toBe(issued);
    expect(refreshTokens.findByHash).toHaveBeenCalledWith(hashToken("raw"));
    expect(users.findById).toHaveBeenCalledWith("user-1");
    expect(refreshTokens.revokeIfActive).toHaveBeenCalledWith("rt-1", now);
    expect(sessions.prepare).toHaveBeenCalledWith(
      expect.objectContaining({ id: "user-1" }),
      "Firefox",
      "fam-1",
    );
    expect(sessions.store).toHaveBeenCalledWith(prepared);
    expect(sessions.issued).toHaveBeenCalledWith(prepared);
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
  });

  it("rotates under the family's lock, inside one unit of work", async () => {
    const seen: string[] = [];
    refreshTokens.lockFamily.mockImplementation(() => seen.push(`lock:${inside}`));
    refreshTokens.revokeIfActive.mockImplementation(() => {
      seen.push(`revoke:${inside}`);
      return Promise.resolve(true);
    });
    sessions.prepare.mockImplementation(() => {
      seen.push(`prepare:${inside}`);
      return prepared;
    });
    sessions.store.mockImplementation(() => {
      seen.push(`store:${inside}`);
      return Promise.resolve();
    });
    sessions.issued.mockImplementation(() => {
      seen.push(`issued:${inside}`);
      return issued;
    });

    await useCase.execute("raw", null);

    expect(uow.run).toHaveBeenCalledTimes(1);
    expect(refreshTokens.lockFamily).toHaveBeenCalledWith("fam-1");
    // The token and the access token are built before the transaction and the
    // answer after it: the transaction holds only the lock and the two writes.
    expect(seen).toEqual([
      "prepare:false",
      "lock:true",
      "revoke:true",
      "store:true",
      "issued:false",
    ]);
  });

  it("answers 401 without a cookie", async () => {
    await expectSignedOut(useCase.execute(undefined, null));
    expect(refreshTokens.findByHash).not.toHaveBeenCalled();
  });

  it("answers 401 for an unknown token", async () => {
    refreshTokens.findByHash.mockResolvedValue(null);
    await expectSignedOut(useCase.execute("raw", null));
    expect(sessions.store).not.toHaveBeenCalled();
  });

  it("refuses a token revoked within the grace period without revoking the family", async () => {
    refreshTokens.findByHash.mockResolvedValue(
      token({ revokedAt: new Date(now.getTime() - REUSE_GRACE_MS) }),
    );
    await expect(useCase.execute("raw", null)).rejects.toBeInstanceOf(RefreshRaceException);
    // A rotation revoked it: the session still has the token that rotation stored.
    expect(refreshTokens.hasActiveToken).toHaveBeenCalledWith("fam-1", now);
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    expect(sessions.store).not.toHaveBeenCalled();
  });

  it("ends the session for a token a sign-out revoked a moment ago, not a race", async () => {
    // A sign-out (here or on another device), a password change or a disabled
    // user revokes the whole family: no live token is left, so nothing to retry for.
    refreshTokens.findByHash.mockResolvedValue(token({ revokedAt: new Date(now.getTime() - 1) }));
    refreshTokens.hasActiveToken.mockResolvedValue(false);

    await expectSignedOut(useCase.execute("raw", null));

    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    expect(uow.run).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).not.toHaveBeenCalled();
  });

  it("measures the grace from after the lookup, which can be slow", async () => {
    // Revoked 10.5 s before the request arrived, but the lookup took a second.
    refreshTokens.findByHash.mockImplementation(() => {
      jest.setSystemTime(now.getTime() + 1_000);
      return Promise.resolve(token({ revokedAt: new Date(now.getTime() - 10_500) }));
    });

    await expectSignedOut(useCase.execute("raw", null));

    expect(refreshTokens.revokeFamily).toHaveBeenCalledWith(
      "fam-1",
      new Date(now.getTime() + 1_000),
    );
  });

  it("revokes the whole family when a token is reused after the grace period", async () => {
    refreshTokens.findByHash.mockResolvedValue(
      token({ revokedAt: new Date(now.getTime() - REUSE_GRACE_MS - 1) }),
    );
    await expectSignedOut(useCase.execute("raw", null));
    expect(refreshTokens.revokeFamily).toHaveBeenCalledWith("fam-1", now);
    // Under the family's lock, so a rotation in flight cannot leave a token alive.
    expect(uow.run).toHaveBeenCalledTimes(1);
    expect(refreshTokens.lockFamily.mock.invocationCallOrder[0]).toBeLessThan(
      refreshTokens.revokeFamily.mock.invocationCallOrder[0]!,
    );
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      "Refresh token reused; signing out session family fam-1",
    );
    expect(sessions.store).not.toHaveBeenCalled();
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
    expect(refreshTokens.lockFamily).toHaveBeenCalledWith("fam-1");
  });

  it("revokes the old token at the time the lock was granted, not when the request came", async () => {
    // A busy server: another request holds the family's lock for 11 s. The
    // revocation time starts the grace for a token sent twice, so it must be
    // the real rotation time, or a retry right after the commit looks like theft.
    refreshTokens.lockFamily.mockImplementation(() => {
      jest.setSystemTime(now.getTime() + 11_000);
      return Promise.resolve();
    });

    await useCase.execute("raw", null);

    expect(refreshTokens.revokeIfActive).toHaveBeenCalledWith(
      "rt-1",
      new Date(now.getTime() + 11_000),
    );
  });

  describe("the deadline", () => {
    const expectBusy = async (promise: Promise<unknown>) => {
      const error = await promise.catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ServerBusyException);
      expect((error as ServerBusyException).getStatus()).toBe(503);
      // A retryable failure: the cookie and the session stay.
      expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
      expect(sessions.issued).not.toHaveBeenCalled();
    };

    it("stays well under the browser's 20-second refresh timeout", () => {
      expect(REFRESH_DEADLINE_MS).toBeLessThanOrEqual(15_000);
    });

    it("still rotates when the lock comes exactly at the deadline", async () => {
      refreshTokens.lockFamily.mockImplementation(() => {
        jest.setSystemTime(now.getTime() + REFRESH_DEADLINE_MS);
        return Promise.resolve();
      });

      await expect(useCase.execute("raw", null)).resolves.toBe(issued);
    });

    it("changes nothing when the lock comes after the deadline", async () => {
      // The browser may already have given up: a rotation now would revoke the
      // cookie it still holds and set one it never reads.
      refreshTokens.lockFamily.mockImplementation(() => {
        jest.setSystemTime(now.getTime() + REFRESH_DEADLINE_MS + 1);
        return Promise.resolve();
      });

      await expectBusy(useCase.execute("raw", null));

      expect(refreshTokens.revokeIfActive).not.toHaveBeenCalled();
      expect(sessions.store).not.toHaveBeenCalled();
    });

    it("counts from the start of the refresh, slow lookups included", async () => {
      refreshTokens.findByHash.mockImplementation(() => {
        jest.setSystemTime(now.getTime() + 8_000);
        return Promise.resolve(token());
      });
      users.findById.mockImplementation(() => {
        jest.setSystemTime(now.getTime() + REFRESH_DEADLINE_MS - 1_000);
        return Promise.resolve(makeUser());
      });
      refreshTokens.lockFamily.mockImplementation(() => {
        jest.setSystemTime(now.getTime() + REFRESH_DEADLINE_MS + 1);
        return Promise.resolve();
      });

      await expectBusy(useCase.execute("raw", null));

      expect(refreshTokens.revokeIfActive).not.toHaveBeenCalled();
    });

    it("rolls the rotation back when its writes end after the deadline", async () => {
      sessions.store.mockImplementation(() => {
        jest.setSystemTime(now.getTime() + REFRESH_DEADLINE_MS + 1);
        return Promise.resolve();
      });

      await expectBusy(useCase.execute("raw", null));

      // Thrown inside the unit of work, so the revocation and the new token roll back.
      expect(uow.run).toHaveBeenCalledTimes(1);
      await expect(uow.run.mock.results[0]!.value).rejects.toBeInstanceOf(ServerBusyException);
    });
  });

  it("answers 401 to the request that lost a rotation race", async () => {
    refreshTokens.revokeIfActive.mockResolvedValue(false);
    await expect(useCase.execute("raw", null)).rejects.toBeInstanceOf(RefreshRaceException);
    expect(refreshTokens.hasActiveToken).toHaveBeenCalledWith("fam-1", now);
    // The loser waited on the lock first, then found the token already rotated.
    expect(refreshTokens.lockFamily.mock.invocationCallOrder[0]).toBeLessThan(
      refreshTokens.revokeIfActive.mock.invocationCallOrder[0]!,
    );
    expect(sessions.store).not.toHaveBeenCalled();
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
  });

  it("ends the session when a sign-out, not a rotation, revoked the token while it waited", async () => {
    refreshTokens.revokeIfActive.mockResolvedValue(false);
    refreshTokens.hasActiveToken.mockResolvedValue(false);

    await expectSignedOut(useCase.execute("raw", null));

    expect(sessions.store).not.toHaveBeenCalled();
  });

  it("takes no lock when it refuses the token before rotating", async () => {
    refreshTokens.findByHash.mockResolvedValue(token({ expiresAt: now }));
    await expectSignedOut(useCase.execute("raw", null));
    expect(uow.run).not.toHaveBeenCalled();
    expect(refreshTokens.lockFamily).not.toHaveBeenCalled();
  });

  it("passes a failed transaction through without ending the session", async () => {
    // A transaction past its timeout on an overloaded server: Prisma rolls it
    // back, so the old token stays valid. The global filter answers 503.
    const timeout = new Error("Transaction already closed");
    sessions.store.mockRejectedValue(timeout);

    const error = await useCase.execute("raw", null).catch((e: unknown) => e);

    expect(error).toBe(timeout);
    expect(error).not.toBeInstanceOf(SessionEndedException);
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    expect(sessions.issued).not.toHaveBeenCalled();
  });

  it("passes a database failure before the rotation through without ending the session", async () => {
    const unreachable = new Error("Can't reach database server");
    refreshTokens.findByHash.mockRejectedValue(unreachable);

    await expect(useCase.execute("raw", null)).rejects.toBe(unreachable);
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    expect(uow.run).not.toHaveBeenCalled();
  });

  it("tells a lost race apart from an ended session", async () => {
    refreshTokens.revokeIfActive.mockResolvedValue(false);
    const error = await useCase.execute("raw", null).catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(SessionEndedException);
    expect((error as RefreshRaceException).getStatus()).toBe(401);
    expect((error as RefreshRaceException).getResponse()).toMatchObject({ code: "REFRESH_RACE" });
  });
});
