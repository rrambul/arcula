import { UserRole } from "@arcula/shared-types";
import type { AccessTokens } from "../../../infrastructure/auth/access-tokens";
import type { AuthConfig } from "../../../infrastructure/auth/auth-config";
import { UserEntity } from "../domain/entities/user.entity";
import { SessionIssuer } from "./session-issuer";
import { hashToken } from "./tokens";

describe("SessionIssuer", () => {
  let refreshTokens: { create: jest.Mock };
  let accessTokens: { sign: jest.Mock };
  let issuer: SessionIssuer;

  const user = new UserEntity({
    id: "user-1",
    email: "ana@example.com",
    passwordHash: "hash",
    role: UserRole.MEMBER,
    disabledAt: null,
    createdAt: new Date(),
  });

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-03-01T12:00:00Z") });
    refreshTokens = { create: jest.fn().mockResolvedValue({}) };
    accessTokens = { sign: jest.fn().mockReturnValue({ token: "access", expiresIn: 900 }) };
    issuer = new SessionIssuer(
      refreshTokens as any,
      accessTokens as unknown as AccessTokens,
      { refreshTokenTtlMs: 1000 } as unknown as AuthConfig,
    );
  });

  afterEach(() => jest.useRealTimers());

  it("stores a hashed refresh token in a new family and signs an access token", async () => {
    const issued = await issuer.issue(user, "Firefox");

    const data = refreshTokens.create.mock.calls[0][0];
    expect(data.userId).toBe("user-1");
    expect(data.tokenHash).toBe(hashToken(issued.refreshToken));
    expect(data.tokenHash).not.toBe(issued.refreshToken);
    expect(data.familyId).toMatch(/^[0-9a-f-]{36}$/);
    expect(data.expiresAt).toEqual(new Date("2026-03-01T12:00:01Z"));
    expect(data.userAgent).toBe("Firefox");
    expect(accessTokens.sign).toHaveBeenCalledWith("user-1");
    expect(issued).toEqual({
      session: {
        accessToken: "access",
        expiresIn: 900,
        user: { id: "user-1", email: "ana@example.com", role: UserRole.MEMBER },
      },
      refreshToken: expect.any(String),
      refreshExpiresAt: new Date("2026-03-01T12:00:01Z"),
    });
  });

  it("starts a different family for each new session", async () => {
    await issuer.issue(user, null);
    await issuer.issue(user, null);
    const [a, b] = refreshTokens.create.mock.calls.map(([data]) => data.familyId);
    expect(a).not.toBe(b);
  });

  it("continues the given family", async () => {
    await issuer.issue(user, null, "fam-1");
    expect(refreshTokens.create.mock.calls[0][0].familyId).toBe("fam-1");
  });

  it("stores no user agent when there is none", async () => {
    await issuer.issue(user, null);
    expect(refreshTokens.create.mock.calls[0][0].userAgent).toBeNull();
  });

  it("cuts a long user agent to 500 characters", async () => {
    await issuer.issue(user, "x".repeat(800));
    expect(refreshTokens.create.mock.calls[0][0].userAgent).toBe("x".repeat(500));
  });

  describe("prepare, store and issued", () => {
    it("prepares a session without touching the database", () => {
      const prepared = issuer.prepare(user, "Firefox", "fam-1");

      expect(refreshTokens.create).not.toHaveBeenCalled();
      expect(accessTokens.sign).toHaveBeenCalledWith("user-1");
      expect(prepared.record).toEqual({
        userId: "user-1",
        tokenHash: hashToken(prepared.refreshToken),
        familyId: "fam-1",
        expiresAt: new Date("2026-03-01T12:00:01Z"),
        userAgent: "Firefox",
      });
      expect(prepared.accessToken).toBe("access");
    });

    it("stores the prepared token and answers the same session issue would", async () => {
      const prepared = issuer.prepare(user, null, "fam-1");
      await issuer.store(prepared);

      expect(refreshTokens.create).toHaveBeenCalledWith(prepared.record);
      expect(issuer.issued(prepared)).toEqual({
        session: {
          accessToken: "access",
          expiresIn: 900,
          user: { id: "user-1", email: "ana@example.com", role: UserRole.MEMBER },
        },
        refreshToken: prepared.refreshToken,
        refreshExpiresAt: new Date("2026-03-01T12:00:01Z"),
      });
    });

    it("leaves the time spent storing the token out of expiresIn", () => {
      const prepared = issuer.prepare(user, null, "fam-1");
      // A slow server took 14.5 s to store the token.
      jest.advanceTimersByTime(14_500);
      expect(issuer.issued(prepared).session.expiresIn).toBe(886);
    });

    it("never answers a negative expiresIn", () => {
      const prepared = issuer.prepare(user, null, "fam-1");
      jest.advanceTimersByTime(1_000_000);
      expect(issuer.issued(prepared).session.expiresIn).toBe(0);
    });
  });
});
