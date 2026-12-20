import { resetPassword } from "../../src/cli/reset-password-command";
import { ADMIN_LOCK_KEY } from "../../src/modules/auth/infrastructure/repositories/prisma-user.repository";
import { prisma, resetDatabase, waitForLockWaiters } from "./database";
import { ADMIN, bootHttpApp, client, closeHttpApp, refreshCookie, setupAdmin } from "./http-app";

/** The admin routes and the reset command, against the real app and database. */

beforeAll(bootHttpApp);
beforeEach(resetDatabase);
afterAll(closeHttpApp);

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** An admin plus one member who joined through an invite. */
async function household() {
  const admin = await setupAdmin();
  const invite = await client()
    .post("/admin/invites")
    .set(bearer(admin.accessToken))
    .send({ email: "bia@home.test" });
  expect(invite.status).toBe(201);
  const token = String(invite.body.url).split("/invite/")[1];
  const member = await client().post("/auth/signup").send({
    email: "bia@home.test",
    password: "long enough pw",
    displayName: "Bia",
    inviteToken: token,
  });
  expect(member.status).toBe(201);
  return {
    admin,
    member: {
      id: member.body.user.id as string,
      accessToken: member.body.accessToken as string,
      refresh: refreshCookie(member)!,
    },
  };
}

describe("invites", () => {
  it("makes a one-time link that signs a member up, and only once", async () => {
    const admin = await setupAdmin();
    const invite = await client().post("/admin/invites").set(bearer(admin.accessToken)).send({});
    expect(invite.body.url).toMatch(/^http:\/\/localhost:3000\/invite\/[A-Za-z0-9_-]{43}$/);
    const token = String(invite.body.url).split("/invite/")[1];

    const first = await client().post("/auth/signup").send({
      email: "bia@home.test",
      password: "long enough pw",
      displayName: "Bia",
      inviteToken: token,
    });
    expect(first.status).toBe(201);
    expect(first.body.user.role).toBe("MEMBER");

    const second = await client().post("/auth/signup").send({
      email: "caio@home.test",
      password: "long enough pw",
      displayName: "Caio",
      inviteToken: token,
    });
    expect(second.status).toBe(400);
  });

  it("keeps an invite locked to its email", async () => {
    const admin = await setupAdmin();
    const invite = await client()
      .post("/admin/invites")
      .set(bearer(admin.accessToken))
      .send({ email: "bia@home.test" });
    const token = String(invite.body.url).split("/invite/")[1];
    const res = await client().post("/auth/signup").send({
      email: "other@home.test",
      password: "long enough pw",
      displayName: "X",
      inviteToken: token,
    });
    expect(res.status).toBe(400);
    // The failed attempt did not use the invite up.
    expect(await prisma.invite.count({ where: { usedAt: null } })).toBe(1);
  });

  it("lists pending invites without their tokens, and deletes one", async () => {
    const admin = await setupAdmin();
    await client().post("/admin/invites").set(bearer(admin.accessToken)).send({ role: "ADMIN" });
    const list = await client().get("/admin/invites").set(bearer(admin.accessToken));
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).not.toHaveProperty("url");
    expect(list.body[0].role).toBe("ADMIN");
    const del = await client()
      .delete(`/admin/invites/${list.body[0].id}`)
      .set(bearer(admin.accessToken));
    expect(del.status).toBe(204);
  });
});

describe("the admin routes", () => {
  it("answer 403 to a member", async () => {
    const { member } = await household();
    for (const path of ["/admin/users", "/admin/invites", "/admin/settings"]) {
      expect((await client().get(path).set(bearer(member.accessToken))).status).toBe(403);
    }
  });

  it("list every user with their name and role", async () => {
    const { admin } = await household();
    const res = await client().get("/admin/users").set(bearer(admin.accessToken));
    expect(
      res.body.map((u: { email: string; role: string; displayName: string }) => [
        u.email,
        u.role,
        u.displayName,
      ]),
    ).toEqual([
      ["admin@home.test", "ADMIN", "Ana"],
      ["bia@home.test", "MEMBER", "Bia"],
    ]);
  });

  it("disabling a user signs them out at once", async () => {
    const { admin, member } = await household();
    const res = await client()
      .patch(`/admin/users/${member.id}`)
      .set(bearer(admin.accessToken))
      .send({ disabled: true });
    expect(res.status).toBe(200);
    expect(res.body.disabledAt).not.toBeNull();

    expect((await client().get("/profile").set(bearer(member.accessToken))).status).toBe(401);
    const refresh = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${member.refresh}`);
    expect(refresh.status).toBe(401);
    const login = await client()
      .post("/auth/login")
      .send({ email: "bia@home.test", password: "long enough pw" });
    expect(login.status).toBe(403);
  });

  it("promoting a member opens the admin routes to them at once", async () => {
    const { admin, member } = await household();
    expect((await client().get("/admin/users").set(bearer(member.accessToken))).status).toBe(403);
    await client()
      .patch(`/admin/users/${member.id}`)
      .set(bearer(admin.accessToken))
      .send({ role: "ADMIN" });
    expect((await client().get("/admin/users").set(bearer(member.accessToken))).status).toBe(200);
  });

  it("refuse to let the admin change or delete their own account", async () => {
    const admin = await setupAdmin();
    const me = await prisma.user.findFirstOrThrow();
    const patch = await client()
      .patch(`/admin/users/${me.id}`)
      .set(bearer(admin.accessToken))
      .send({ role: "MEMBER" });
    expect(patch.status).toBe(400);
    const del = await client().delete(`/admin/users/${me.id}`).set(bearer(admin.accessToken));
    expect(del.status).toBe(400);
  });

  it("delete another user and everything they own", async () => {
    const { admin, member } = await household();
    await prisma.category.create({ data: { userId: member.id, name: "Casa", type: "EXPENSE" } });
    const res = await client().delete(`/admin/users/${member.id}`).set(bearer(admin.accessToken));
    expect(res.status).toBe(204);
    expect(await prisma.user.count({ where: { id: member.id } })).toBe(0);
    expect(await prisma.category.count({ where: { userId: member.id } })).toBe(0);
  });

  it("make a reset link that sets a new password once", async () => {
    const { admin, member } = await household();
    const link = await client()
      .post(`/admin/users/${member.id}/reset-link`)
      .set(bearer(admin.accessToken));
    expect(link.status).toBe(201);
    const token = new URL(link.body.url).searchParams.get("token")!;

    const confirm = await client()
      .post("/auth/reset/confirm")
      .send({ token, password: "a new password here" });
    expect(confirm.status).toBe(204);
    const again = await client()
      .post("/auth/reset/confirm")
      .send({ token, password: "another password" });
    expect(again.status).toBe(400);
    // The old session ended with the reset.
    const refresh = await client()
      .post("/auth/refresh")
      .set("Cookie", `arcula_refresh=${member.refresh}`);
    expect(refresh.status).toBe(401);
    const login = await client()
      .post("/auth/login")
      .send({ email: "bia@home.test", password: "a new password here" });
    expect(login.status).toBe(200);
  });

  it("a reset ends the user's other pending reset links", async () => {
    const { admin, member } = await household();
    const tokenOf = async () => {
      const link = await client()
        .post(`/admin/users/${member.id}/reset-link`)
        .set(bearer(admin.accessToken));
      expect(link.status).toBe(201);
      return new URL(link.body.url).searchParams.get("token")!;
    };
    const first = await tokenOf();
    const second = await tokenOf();

    const confirm = await client()
      .post("/auth/reset/confirm")
      .send({ token: first, password: "a new password here" });
    expect(confirm.status).toBe(204);
    const stale = await client()
      .post("/auth/reset/confirm")
      .send({ token: second, password: "a password of mine" });
    expect(stale.status).toBe(400);
    const login = await client()
      .post("/auth/login")
      .send({ email: "bia@home.test", password: "a new password here" });
    expect(login.status).toBe(200);
  });

  it("demoting an admin deletes the invites they made, and their links stop working", async () => {
    const { admin, member } = await household();
    await client()
      .patch(`/admin/users/${member.id}`)
      .set(bearer(admin.accessToken))
      .send({ role: "ADMIN" });
    const invite = await client().post("/admin/invites").set(bearer(member.accessToken)).send({});
    expect(invite.status).toBe(201);
    const kept = await client().post("/admin/invites").set(bearer(admin.accessToken)).send({});
    expect(kept.status).toBe(201);
    expect(await prisma.invite.count({ where: { usedAt: null } })).toBe(2);

    const demote = await client()
      .patch(`/admin/users/${member.id}`)
      .set(bearer(admin.accessToken))
      .send({ role: "MEMBER" });
    expect(demote.status).toBe(200);

    // Only the demoted admin's invite is gone; the used one that brought them in stays.
    expect(await prisma.invite.count({ where: { usedAt: null, createdById: member.id } })).toBe(0);
    expect(await prisma.invite.count({ where: { usedAt: null } })).toBe(1);
    const signup = await client()
      .post("/auth/signup")
      .send({
        email: "caio@home.test",
        password: "long enough pw",
        displayName: "Caio",
        inviteToken: String(invite.body.url).split("/invite/")[1],
      });
    expect(signup.status).toBe(400);
  });

  it("refuses changes from an admin whom another admin demoted", async () => {
    const { admin, member } = await household();
    await client()
      .patch(`/admin/users/${member.id}`)
      .set(bearer(admin.accessToken))
      .send({ role: "ADMIN" });
    // Bia demotes Ana; Ana's next change must not go through.
    const ana = await prisma.user.findFirstOrThrow({ where: { email: ADMIN.email } });
    const demote = await client()
      .patch(`/admin/users/${ana.id}`)
      .set(bearer(member.accessToken))
      .send({ role: "MEMBER" });
    expect(demote.status).toBe(200);
    const late = await client()
      .patch(`/admin/users/${member.id}`)
      .set(bearer(admin.accessToken))
      .send({ role: "MEMBER" });
    expect(late.status).toBe(403);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: member.id } })).role).toBe("ADMIN");
  });

  it("leaves one admin when two admins demote each other at the same moment", async () => {
    const { admin, member } = await household();
    await client()
      .patch(`/admin/users/${member.id}`)
      .set(bearer(admin.accessToken))
      .send({ role: "ADMIN" });
    const ana = await prisma.user.findFirstOrThrow({ where: { email: ADMIN.email } });

    let results!: Promise<{ status: number }[]>;
    // Both requests pass the guard (both are admins), then queue on the administration lock.
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ADMIN_LOCK_KEY})`;
        results = Promise.all([
          client()
            .patch(`/admin/users/${member.id}`)
            .set(bearer(admin.accessToken))
            .send({ role: "MEMBER" }),
          client()
            .patch(`/admin/users/${ana.id}`)
            .set(bearer(member.accessToken))
            .send({ role: "MEMBER" }),
        ]);
        await waitForLockWaiters(2);
      },
      { timeout: 15_000 },
    );

    expect((await results).map((r) => r.status).sort()).toEqual([200, 403]);
    expect(await prisma.user.count({ where: { role: "ADMIN" } })).toBe(1);
  });

  it("open and close sign-up", async () => {
    const admin = await setupAdmin();
    const opened = await client()
      .patch("/admin/settings")
      .set(bearer(admin.accessToken))
      .send({ signupMode: "OPEN" });
    expect(opened.body).toEqual({ signupMode: "OPEN" });
    expect((await client().get("/auth/setup")).body.signupOpen).toBe(true);
    const signup = await client()
      .post("/auth/signup")
      .send({ email: "caio@home.test", password: "long enough pw", displayName: "Caio" });
    expect(signup.status).toBe(201);
  });
});

describe("neither user can read the other's data", () => {
  it("keeps each user's categories to themselves", async () => {
    const { admin, member } = await household();
    await client()
      .post("/categories")
      .set(bearer(admin.accessToken))
      .send({ name: "Admin only", type: "EXPENSE" });
    await client()
      .post("/categories")
      .set(bearer(member.accessToken))
      .send({ name: "Bia only", type: "EXPENSE" });
    const mine = await client().get("/categories").set(bearer(member.accessToken));
    const names = (mine.body as { name: string }[]).map((c) => c.name);
    expect(names).toContain("Bia only");
    expect(names).not.toContain("Admin only");
  });
});

describe("the reset command", () => {
  it("prints a working reset link for an account", async () => {
    await setupAdmin();
    const lines: string[] = [];
    const code = await resetPassword(ADMIN.email.toUpperCase(), {
      log: (l) => lines.push(l),
      error: (l) => lines.push(l),
    });
    expect(code).toBe(0);
    const url = lines.find((l) => l.startsWith("http"))!;
    const token = new URL(url).searchParams.get("token")!;
    const confirm = await client()
      .post("/auth/reset/confirm")
      .send({ token, password: "rescued password" });
    expect(confirm.status).toBe(204);
  });

  it("fails for an unknown email and without one", async () => {
    const errors: string[] = [];
    const out = { log: () => undefined, error: (l: string) => errors.push(l) };
    expect(await resetPassword("nobody@home.test", out)).toBe(1);
    expect(await resetPassword(undefined, out)).toBe(2);
    expect(errors).toHaveLength(2);
  });
});
