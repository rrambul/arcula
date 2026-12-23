import { randomBytes } from "node:crypto";
import { hashToken } from "../../src/modules/auth/application/tokens";
import { prisma, resetDatabase, waitForLockWaiters } from "./database";
import {
  ADMIN,
  bootHttpApp,
  client,
  closeHttpApp,
  refreshCookie,
  setupAdmin,
  setupCode,
} from "./http-app";

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
/** Access tokens carry their issue time in whole seconds: wait for the next one. */
const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1_100));

/**
 * The built-in auth against the real AppModule, guard and database: first-run
 * setup, sign-in, refresh rotation with reuse detection, sign-out, and the
 * limits on password guessing.
 */

beforeAll(bootHttpApp);
beforeEach(resetDatabase);
afterAll(closeHttpApp);

describe("first-run setup", () => {
  it("reports that setup is needed until the first account exists", async () => {
    expect((await client().get("/auth/setup")).body).toEqual({
      needsSetup: true,
      signupOpen: false,
      emailEnabled: false,
    });
    await setupAdmin();
    expect((await client().get("/auth/setup")).body.needsSetup).toBe(false);
  });

  it("makes the first account an admin and signs it in", async () => {
    const res = await client()
      .post("/auth/setup")
      .send({ ...ADMIN, setupCode: setupCode() });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: "admin@home.test", role: "ADMIN" });
    expect(res.body.expiresIn).toBe(900);
    const cookie = (res.headers["set-cookie"] as unknown as string[])[0]!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);

    const me = await client()
      .get("/auth/me")
      .set("Authorization", `Bearer ${res.body.accessToken}`);
    expect(me.body).toMatchObject({ email: "admin@home.test", role: "ADMIN" });
    const profile = await client()
      .get("/profile")
      .set("Authorization", `Bearer ${res.body.accessToken}`);
    expect(profile.body.displayName).toBe("Ana");
  });

  it("gives exactly one admin when two setups race", async () => {
    const code = setupCode();
    const results = await Promise.all([
      client()
        .post("/auth/setup")
        .send({ ...ADMIN, setupCode: code }),
      client()
        .post("/auth/setup")
        .send({ ...ADMIN, email: "other@home.test", setupCode: code }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.user.count()).toBe(1);
  });

  it("refuses a wrong setup code and creates no account", async () => {
    const code = setupCode();
    const wrong = code.replace(/^./, (c) => (c === "A" ? "B" : "A"));
    const res = await client()
      .post("/auth/setup")
      .send({ ...ADMIN, setupCode: wrong });
    expect(res.status).toBe(403);
    expect(await prisma.user.count()).toBe(0);
    const missing = await client().post("/auth/setup").send(ADMIN);
    expect(missing.status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
    // The right code still works after the failures, in any case and without dashes.
    const right = await client()
      .post("/auth/setup")
      .send({ ...ADMIN, setupCode: code.toLowerCase().replace(/-/g, "") });
    expect(right.status).toBe(201);
  });

  it("refuses setup once an account exists", async () => {
    await setupAdmin();
    const res = await client()
      .post("/auth/setup")
      .send({ ...ADMIN, email: "late@home.test", setupCode: setupCode() });
    expect(res.status).toBe(409);
  });

  it("spends the code: the one used for setup does not work again", async () => {
    const code = setupCode();
    await client()
      .post("/auth/setup")
      .send({ ...ADMIN, setupCode: code });
    await prisma.user.deleteMany();
    const res = await client()
      .post("/auth/setup")
      .send({ ...ADMIN, setupCode: code });
    expect(res.status).toBe(403);
  });
});

describe("sign-in", () => {
  it("signs in with the right password, case-insensitive on the email", async () => {
    await setupAdmin();
    const res = await client()
      .post("/auth/login")
      .send({ email: "ADMIN@home.test", password: ADMIN.password });
    expect(res.status).toBe(200);
    expect(refreshCookie(res)).toBeDefined();
  });

  it("gives the same answer for an unknown email and a wrong password", async () => {
    await setupAdmin();
    const wrong = await client()
      .post("/auth/login")
      .send({ email: ADMIN.email, password: "not it at all" });
    const unknown = await client()
      .post("/auth/login")
      .send({ email: "nobody@home.test", password: "not it at all" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it("allows 5 login attempts a minute from one address", async () => {
    await setupAdmin();
    const from = client("192.0.2.7");
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      // A second apart, so only the per-minute limit applies.
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1_050));
      const res = await from.post("/auth/login").send({ email: ADMIN.email, password: "wrong!" });
      statuses.push(res.status);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  }, 20_000);

  it("locks an account after 10 failures from different addresses, even for the right password", async () => {
    await client()
      .post("/auth/setup")
      .send({ ...ADMIN, email: "locked@home.test", setupCode: setupCode() });
    for (let i = 0; i < 10; i++) {
      const res = await client()
        .post("/auth/login")
        .send({ email: "locked@home.test", password: "a wrong guess" });
      expect(res.status).toBe(401);
    }
    const right = await client()
      .post("/auth/login")
      .send({ email: "locked@home.test", password: ADMIN.password });
    expect(right.status).toBe(429);
    expect(refreshCookie(right)).toBeUndefined();
  });

  it("refuses a sign-in another site starts", async () => {
    await setupAdmin();
    const res = await client()
      .post("/auth/login")
      .set("Sec-Fetch-Site", "cross-site")
      .send({ email: ADMIN.email, password: ADMIN.password });
    expect(res.status).toBe(403);
    expect(refreshCookie(res)).toBeUndefined();
    const sameOrigin = await client()
      .post("/auth/login")
      .set("Sec-Fetch-Site", "same-origin")
      .send({ email: ADMIN.email, password: ADMIN.password });
    expect(sameOrigin.status).toBe(200);
  });

  it("refuses a form-encoded sign-in (no form on another site can post one)", async () => {
    await setupAdmin();
    const res = await client()
      .post("/auth/login")
      .type("form")
      .send({ email: ADMIN.email, password: ADMIN.password });
    expect(res.status).toBe(400);
    expect(refreshCookie(res)).toBeUndefined();
  });

  it("refuses a disabled account, and its existing access token", async () => {
    const { accessToken } = await setupAdmin();
    await prisma.user.updateMany({ data: { disabledAt: new Date() } });
    const res = await client().post("/auth/login").send(ADMIN);
    expect(res.status).toBe(403);
    // The guard has not cached this user yet (setup is a public route), so it reads the account.
    const fresh = await client().get("/auth/me").set("Authorization", `Bearer ${accessToken}`);
    expect(fresh.status).toBe(401);
  });
});

describe("the guard", () => {
  it("refuses a request without a token, with a forged one, and with garbage", async () => {
    await setupAdmin();
    expect((await client().get("/profile")).status).toBe(401);
    const jwt = await import("jsonwebtoken");
    const user = await prisma.user.findFirstOrThrow();
    const forged = jwt.default.sign({}, "a-different-secret-of-enough-length!!", {
      subject: user.id,
      issuer: "arcula",
      audience: "arcula",
      expiresIn: 900,
    });
    expect((await client().get("/profile").set("Authorization", `Bearer ${forged}`)).status).toBe(
      401,
    );
    // An "alg: none" token, built by hand: the library refuses to sign one.
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const unsigned = `${part({ alg: "none", typ: "JWT" })}.${part({
      sub: user.id,
      iss: "arcula",
      aud: "arcula",
      exp: Math.floor(Date.now() / 1000) + 900,
    })}.`;
    expect((await client().get("/profile").set("Authorization", `Bearer ${unsigned}`)).status).toBe(
      401,
    );
    expect((await client().get("/profile").set("Authorization", "Bearer x.y.z")).status).toBe(401);
  });

  it("refuses a valid token once the user is deleted", async () => {
    const { accessToken } = await setupAdmin();
    await prisma.user.deleteMany();
    const res = await client().get("/profile").set("Authorization", `Bearer ${accessToken}`);
    expect(res.status).toBe(401);
  });
});

describe("rate limits", () => {
  it("gives two signed-in users behind one address their own buckets", async () => {
    const ana = await setupAdmin();
    await prisma.instanceSettings.create({ data: { id: 1, signupMode: "OPEN" } });
    const bia = await client()
      .post("/auth/signup")
      .send({ email: "bia@home.test", password: "long enough pw", displayName: "Bia" });
    expect(bia.status).toBe(201);

    const household = client("192.0.2.200");
    const statuses: number[] = [];
    // 101 requests in batches of 10 a second apart: only the 100-a-minute limit applies.
    for (let sent = 0; sent < 101; sent += 10) {
      if (sent > 0) await nextSecond();
      const batch = await Promise.all(
        Array.from({ length: Math.min(10, 101 - sent) }, () =>
          household.get("/auth/me").set(bearer(ana.accessToken)),
        ),
      );
      statuses.push(...batch.map((r) => r.status));
    }
    expect(statuses.filter((s) => s === 200)).toHaveLength(100);
    expect(statuses.at(-1)).toBe(429);

    const other = await household.get("/auth/me").set(bearer(bia.body.accessToken as string));
    expect(other.status).toBe(200);
  }, 40_000);
});

describe("refresh", () => {
  it("rotates the token: the new one works, the old one is revoked", async () => {
    const { refresh } = await setupAdmin();
    const first = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    expect(first.status).toBe(200);
    const next = refreshCookie(first)!;
    expect(next).not.toBe(refresh);

    const second = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${next}`);
    expect(second.status).toBe(200);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
  });

  it("refuses a request without the cookie and clears a bad one", async () => {
    await setupAdmin();
    expect((await client().post("/auth/refresh")).status).toBe(401);
    const bad = await client().post("/auth/refresh").set("Cookie", "arcula_refresh=nope");
    expect(bad.status).toBe(401);
    expect((bad.headers["set-cookie"] as unknown as string[])[0]).toMatch(/arcula_refresh=;/);
    // The code tells the browser the session really ended (a race or a busy server does not).
    expect(bad.body.code).toBe("SIGNED_OUT");
  });

  it("revokes the whole family when an old token is used after the grace period", async () => {
    const { refresh } = await setupAdmin();
    const rotated = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    const current = refreshCookie(rotated)!;
    // Pretend the first token was rotated a minute ago.
    await prisma.refreshToken.updateMany({
      where: { revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 60_000) },
    });

    const replay = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    expect(replay.status).toBe(401);
    // The thief's replay also signed out the holder of the newest token.
    const victim = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${current}`);
    expect(victim.status).toBe(401);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
  });

  it("refuses, without revoking the family, a token reused within the grace period", async () => {
    const { refresh } = await setupAdmin();
    const rotated = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    const current = refreshCookie(rotated)!;

    const sameMoment = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${refresh}`);
    expect(sameMoment.status).toBe(401);
    expect(sameMoment.body.code).toBe("REFRESH_RACE");
    expect(sameMoment.headers["set-cookie"]).toBeUndefined();
    const stillFine = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${current}`);
    expect(stillFine.status).toBe(200);
  });

  it("ends, not races, a rotated token whose session was then signed out", async () => {
    const { refresh } = await setupAdmin();
    const rotated = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    await client()
      .post("/auth/logout")
      .set("Cookie", `arcula_refresh=${refreshCookie(rotated)!}`);

    // The old token was revoked by a rotation a moment ago, but no token of its
    // session is left: retrying would not help, so the browser signs out.
    const late = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    expect(late.status).toBe(401);
    expect(late.body.code).toBe("SIGNED_OUT");
  });

  it("rotates only once when two requests send the same token at the same moment", async () => {
    const { refresh } = await setupAdmin();
    const results = await Promise.all([
      client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`),
      client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
  });

  it("answers 503 and keeps the session when the rotation runs past its transaction timeout", async () => {
    // What an overloaded server does: the rotation's transaction cannot finish
    // in time. Here another transaction holds the family's lock until the
    // 15-second timeout has passed. The rotation must roll back, answer a
    // retryable 503 and leave the cookie and the old token alone, so the retry
    // signs nobody out.
    const { refresh } = await setupAdmin();
    const { familyId } = await prisma.refreshToken.findFirstOrThrow({ where: { revokedAt: null } });
    let locked: () => void = () => undefined;
    const isLocked = new Promise<void>((resolve) => (locked = resolve));
    const holder = prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${familyId}))`;
        locked();
        await new Promise((resolve) => setTimeout(resolve, 16_000));
      },
      { timeout: 60_000 },
    );
    await isLocked;

    const stuck = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    await holder;

    expect(stuck.status).toBe(503);
    expect(stuck.headers["retry-after"]).toBe("2");
    expect(stuck.headers["set-cookie"]).toBeUndefined();
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);

    const retry = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    expect(retry.status).toBe(200);
    expect(refreshCookie(retry)).toBeDefined();
  }, 60_000);

  it("rolls back a rotation whose lock comes after the deadline, before the transaction times out", async () => {
    // The browser gives up on a refresh after 20 seconds. A rotation that
    // committed after that would revoke the cookie the browser still holds.
    // Here the family's lock comes 13 seconds in: past the 12-second deadline,
    // inside the 15-second transaction timeout, so only the deadline stops it.
    const { refresh } = await setupAdmin();
    const { familyId } = await prisma.refreshToken.findFirstOrThrow({ where: { revokedAt: null } });
    let locked: () => void = () => undefined;
    const isLocked = new Promise<void>((resolve) => (locked = resolve));
    const holder = prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${familyId}))`;
        locked();
        await new Promise((resolve) => setTimeout(resolve, 13_000));
      },
      { timeout: 60_000 },
    );
    await isLocked;

    const late = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    await holder;

    expect(late.status).toBe(503);
    expect(late.body.code).toBe("SERVER_BUSY");
    expect(late.headers["retry-after"]).toBe("2");
    expect(late.headers["set-cookie"]).toBeUndefined();
    // Nothing changed: the old token is the session's only one, still live.
    const tokens = await prisma.refreshToken.findMany({ where: { familyId } });
    expect(tokens).toHaveLength(1);
    expect(tokens[0]!.revokedAt).toBeNull();

    const retry = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    expect(retry.status).toBe(200);
  }, 60_000);
});

describe("sign-out and sessions", () => {
  it("logout revokes the session and clears the cookie", async () => {
    const { refresh } = await setupAdmin();
    const res = await client().post("/auth/logout").set("Cookie", `arcula_refresh=${refresh}`);
    expect(res.status).toBe(204);
    expect((res.headers["set-cookie"] as unknown as string[])[0]).toMatch(/arcula_refresh=;/);
    const after = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    expect(after.status).toBe(401);
    // Revoked a moment ago, but by a sign-out: the session is over, not in a race.
    expect(after.body.code).toBe("SIGNED_OUT");
  });

  it("lists sessions with the current one marked, and revokes another", async () => {
    const { accessToken, refresh } = await setupAdmin();
    await client().post("/auth/login").set("User-Agent", "Phone").send(ADMIN);

    const list = await client()
      .get("/auth/sessions")
      .set("Authorization", `Bearer ${accessToken}`)
      .set("Cookie", `arcula_refresh=${refresh}`);
    expect(list.body).toHaveLength(2);
    const other = (list.body as { id: string; current: boolean; userAgent: string }[]).find(
      (s) => !s.current,
    )!;
    expect(other.userAgent).toBe("Phone");

    const revoke = await client()
      .delete(`/auth/sessions/${other.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(revoke.status).toBe(204);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
  });

  it("changing the password signs out the other sessions and keeps this one", async () => {
    const { accessToken, refresh } = await setupAdmin();
    const phone = refreshCookie(await client().post("/auth/login").send(ADMIN))!;

    const res = await client()
      .post("/auth/password")
      .set("Authorization", `Bearer ${accessToken}`)
      .set("Cookie", `arcula_refresh=${refresh}`)
      .send({ currentPassword: ADMIN.password, newPassword: "a brand new passphrase" });
    expect(res.status).toBe(204);

    expect(
      (await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${phone}`)).status,
    ).toBe(401);
    expect(
      (await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`)).status,
    ).toBe(200);
    const login = await client()
      .post("/auth/login")
      .send({ email: ADMIN.email, password: "a brand new passphrase" });
    expect(login.status).toBe(200);
  });

  it("changing the password ends every access token issued before it", async () => {
    const { accessToken, refresh } = await setupAdmin();
    const phone = await client().post("/auth/login").send(ADMIN);
    expect((await client().get("/profile").set(bearer(accessToken))).status).toBe(200);
    await nextSecond();

    const res = await client()
      .post("/auth/password")
      .set(bearer(accessToken))
      .set("Cookie", `arcula_refresh=${refresh}`)
      .send({ currentPassword: ADMIN.password, newPassword: "a brand new passphrase" });
    expect(res.status).toBe(204);

    expect((await client().get("/profile").set(bearer(accessToken))).status).toBe(401);
    const phoneToken = phone.body.accessToken as string;
    expect((await client().get("/profile").set(bearer(phoneToken))).status).toBe(401);
    // This tab refreshes once, and its new token works.
    const refreshed = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${refresh}`);
    expect(refreshed.status).toBe(200);
    const fresh = refreshed.body.accessToken as string;
    expect((await client().get("/profile").set(bearer(fresh))).status).toBe(200);
  });

  it("signing another device out ends its access token at once", async () => {
    const { accessToken, refresh } = await setupAdmin();
    const phone = await client().post("/auth/login").set("User-Agent", "Phone").send(ADMIN);
    const phoneToken = phone.body.accessToken as string;
    expect((await client().get("/profile").set(bearer(phoneToken))).status).toBe(200);
    await nextSecond();

    const list = await client()
      .get("/auth/sessions")
      .set(bearer(accessToken))
      .set("Cookie", `arcula_refresh=${refresh}`);
    const other = (list.body as { id: string; current: boolean }[]).find((s) => !s.current)!;
    const revoke = await client().delete(`/auth/sessions/${other.id}`).set(bearer(accessToken));
    expect(revoke.status).toBe(204);

    expect((await client().get("/profile").set(bearer(phoneToken))).status).toBe(401);
    const phoneRefresh = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${refreshCookie(phone)!}`);
    expect(phoneRefresh.status).toBe(401);
    expect(phoneRefresh.body.code).toBe("SIGNED_OUT");
    expect((phoneRefresh.headers["set-cookie"] as unknown as string[])[0]).toMatch(
      /arcula_refresh=;/,
    );
    // This device keeps its session: one refresh and it is back in.
    const refreshed = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${refresh}`);
    expect(refreshed.status).toBe(200);
    const fresh = refreshed.body.accessToken as string;
    expect((await client().get("/profile").set(bearer(fresh))).status).toBe(200);
  });
});

describe("signing out every other device", () => {
  it("revokes every other session and its access token, and keeps this one", async () => {
    const { accessToken, refresh } = await setupAdmin();
    const phone = await client().post("/auth/login").set("User-Agent", "Phone").send(ADMIN);
    const laptop = await client().post("/auth/login").set("User-Agent", "Laptop").send(ADMIN);
    const phoneToken = phone.body.accessToken as string;
    expect((await client().get("/profile").set(bearer(phoneToken))).status).toBe(200);
    await nextSecond();

    const res = await client()
      .delete("/auth/sessions")
      .set(bearer(accessToken))
      .set("Cookie", `arcula_refresh=${refresh}`);
    expect(res.status).toBe(204);

    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
    expect((await client().get("/profile").set(bearer(phoneToken))).status).toBe(401);
    for (const other of [phone, laptop]) {
      const again = await client()
        .post("/auth/refresh")
        .set("Cookie", `arcula_refresh=${refreshCookie(other)!}`);
      expect(again.status).toBe(401);
    }
    // This device refreshes once and is back in, alone in the list.
    const refreshed = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${refresh}`);
    expect(refreshed.status).toBe(200);
    const list = await client()
      .get("/auth/sessions")
      .set(bearer(refreshed.body.accessToken as string))
      .set("Cookie", `arcula_refresh=${refreshCookie(refreshed)!}`);
    expect(list.body).toEqual([expect.objectContaining({ current: true })]);
  });

  it("revokes nothing without this device's own session cookie", async () => {
    const { accessToken } = await setupAdmin();
    await client().post("/auth/login").send(ADMIN);

    const res = await client().delete("/auth/sessions").set(bearer(accessToken));
    expect(res.status).toBe(400);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(2);
  });

  it("never touches another user's sessions", async () => {
    const { accessToken, refresh } = await setupAdmin();
    await prisma.instanceSettings.create({ data: { id: 1, signupMode: "OPEN" } });
    const signup = await client()
      .post("/auth/signup")
      .send({ email: "bia@home.test", password: "long enough pw", displayName: "Bia" });
    expect(signup.status).toBe(201);

    const res = await client()
      .delete("/auth/sessions")
      .set(bearer(accessToken))
      .set("Cookie", `arcula_refresh=${refresh}`);
    expect(res.status).toBe(204);
    const member = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${refreshCookie(signup)!}`);
    expect(member.status).toBe(200);
  });
});

describe("a sign-out that races a rotation", () => {
  /**
   * Plays a rotation of the family that is in flight: the old token revoked and
   * the next one stored, under the family's lock, not committed yet. The
   * revocation starts meanwhile, and the rotation commits only once it waits on
   * a lock. Without the family lock the revocation waits on the old token's row
   * only, never sees the new token, and leaves it alive.
   */
  async function whileRotating<T>(familyId: string, revocation: () => Promise<T>): Promise<T> {
    let result!: Promise<T>;
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${familyId}))`;
        const old = await tx.refreshToken.findFirstOrThrow({
          where: { familyId, revokedAt: null },
        });
        await tx.refreshToken.update({ where: { id: old.id }, data: { revokedAt: new Date() } });
        await tx.refreshToken.create({
          data: {
            userId: old.userId,
            familyId,
            tokenHash: randomBytes(32).toString("hex"),
            expiresAt: new Date(Date.now() + 86_400_000),
          },
        });
        result = revocation();
        await waitForLockWaiters(1);
      },
      { timeout: 15_000 },
    );
    return result;
  }

  /** Signs in a second device; returns the family of its session. */
  async function phoneFamily(): Promise<string> {
    const phone = await client().post("/auth/login").set("User-Agent", "Phone").send(ADMIN);
    expect(phone.status).toBe(200);
    const row = await prisma.refreshToken.findFirstOrThrow({ where: { userAgent: "Phone" } });
    return row.familyId;
  }

  const liveTokens = (familyId: string) =>
    prisma.refreshToken.count({ where: { familyId, revokedAt: null } });

  it("signing one device out revokes the token its rotation stores", async () => {
    const { accessToken } = await setupAdmin();
    const familyId = await phoneFamily();

    const res = await whileRotating(familyId, async () =>
      client().delete(`/auth/sessions/${familyId}`).set(bearer(accessToken)),
    );

    expect(res.status).toBe(204);
    expect(await liveTokens(familyId)).toBe(0);
  });

  it("signing out every other device revokes the token a rotation stores", async () => {
    const { accessToken, refresh } = await setupAdmin();
    const familyId = await phoneFamily();

    const res = await whileRotating(familyId, async () =>
      client()
        .delete("/auth/sessions")
        .set(bearer(accessToken))
        .set("Cookie", `arcula_refresh=${refresh}`),
    );

    expect(res.status).toBe(204);
    expect(await liveTokens(familyId)).toBe(0);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
  });

  it("changing the password revokes the token another device's rotation stores", async () => {
    const { accessToken, refresh } = await setupAdmin();
    const familyId = await phoneFamily();

    const res = await whileRotating(familyId, async () =>
      client()
        .post("/auth/password")
        .set(bearer(accessToken))
        .set("Cookie", `arcula_refresh=${refresh}`)
        .send({ currentPassword: ADMIN.password, newPassword: "a brand new passphrase" }),
    );

    expect(res.status).toBe(204);
    expect(await liveTokens(familyId)).toBe(0);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
  });
  it("signing a device out by its id in upper case still waits for its rotation", async () => {
    // The advisory key hashes the id's text: an uppercase id from the URL
    // must take the same lock as the lowercase one the rotation took.
    const { accessToken } = await setupAdmin();
    const familyId = await phoneFamily();

    const res = await whileRotating(familyId, async () =>
      client().delete(`/auth/sessions/${familyId.toUpperCase()}`).set(bearer(accessToken)),
    );

    expect(res.status).toBe(204);
    expect(await liveTokens(familyId)).toBe(0);
  });

  it("a password reset revokes the token another device's rotation stores", async () => {
    await setupAdmin();
    const familyId = await phoneFamily();
    const { userId } = await prisma.refreshToken.findFirstOrThrow({ where: { familyId } });
    const link = randomBytes(32).toString("base64url");
    await prisma.passwordResetToken.create({
      data: { userId, tokenHash: hashToken(link), expiresAt: new Date(Date.now() + 3_600_000) },
    });

    const res = await whileRotating(familyId, async () =>
      client()
        .post("/auth/reset/confirm")
        .send({ token: link, password: "a brand new passphrase" }),
    );

    expect(res.status).toBe(204);
    expect(await liveTokens(familyId)).toBe(0);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
  });

  it("disabling a user revokes the token their rotation stores", async () => {
    const { accessToken } = await setupAdmin();
    await prisma.instanceSettings.create({ data: { id: 1, signupMode: "OPEN" } });
    const signup = await client()
      .post("/auth/signup")
      .send({ email: "bia@home.test", password: "long enough pw", displayName: "Bia" });
    expect(signup.status).toBe(201);
    const memberId = String(signup.body.user.id);
    const { familyId } = await prisma.refreshToken.findFirstOrThrow({
      where: { userId: memberId },
    });

    const res = await whileRotating(familyId, async () =>
      client().patch(`/admin/users/${memberId}`).set(bearer(accessToken)).send({ disabled: true }),
    );

    expect(res.status).toBe(200);
    expect(await liveTokens(familyId)).toBe(0);
  });
});

describe("sign-up", () => {
  it("needs an invite while sign-up is invite-only", async () => {
    await setupAdmin();
    const res = await client()
      .post("/auth/signup")
      .send({ email: "bia@home.test", password: "long enough pw", displayName: "Bia" });
    expect(res.status).toBe(403);
  });

  it("accepts anyone once sign-up is open, as a member", async () => {
    await setupAdmin();
    await prisma.instanceSettings.create({ data: { id: 1, signupMode: "OPEN" } });
    const res = await client()
      .post("/auth/signup")
      .send({ email: "bia@home.test", password: "long enough pw", displayName: "Bia" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("MEMBER");
  });

  it("answers 409 for an email already in use", async () => {
    await setupAdmin();
    await prisma.instanceSettings.create({ data: { id: 1, signupMode: "OPEN" } });
    const res = await client()
      .post("/auth/signup")
      .send({ email: ADMIN.email, password: "long enough pw", displayName: "Dup" });
    expect(res.status).toBe(409);
  });
});

describe("password reset", () => {
  it("answers 204 without email, whether or not the account exists", async () => {
    await setupAdmin();
    expect((await client().post("/auth/reset/request").send({ email: ADMIN.email })).status).toBe(
      204,
    );
    expect(
      (await client().post("/auth/reset/request").send({ email: "nobody@home.test" })).status,
    ).toBe(204);
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });

  it("refuses an unknown reset token", async () => {
    const res = await client()
      .post("/auth/reset/confirm")
      .send({ token: "made-up", password: "a long password" });
    expect(res.status).toBe(400);
  });
});
