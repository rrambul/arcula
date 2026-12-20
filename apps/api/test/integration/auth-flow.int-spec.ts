import { prisma, resetDatabase } from "./database";
import { ADMIN, bootHttpApp, client, closeHttpApp, refreshCookie, setupAdmin } from "./http-app";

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
    const res = await client().post("/auth/setup").send(ADMIN);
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
    const results = await Promise.all([
      client().post("/auth/setup").send(ADMIN),
      client()
        .post("/auth/setup")
        .send({ ...ADMIN, email: "other@home.test" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.user.count()).toBe(1);
  });

  it("refuses setup once an account exists", async () => {
    await setupAdmin();
    const res = await client()
      .post("/auth/setup")
      .send({ ...ADMIN, email: "late@home.test" });
    expect(res.status).toBe(409);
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
    const stillFine = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${current}`);
    expect(stillFine.status).toBe(200);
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
});

describe("sign-out and sessions", () => {
  it("logout revokes the session and clears the cookie", async () => {
    const { refresh } = await setupAdmin();
    const res = await client().post("/auth/logout").set("Cookie", `arcula_refresh=${refresh}`);
    expect(res.status).toBe(204);
    expect((res.headers["set-cookie"] as unknown as string[])[0]).toMatch(/arcula_refresh=;/);
    const after = await client().post("/auth/refresh").set("Cookie", `arcula_refresh=${refresh}`);
    expect(after.status).toBe(401);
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
