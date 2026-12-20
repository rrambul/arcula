import { ACTIVE_USER_TTL_MS, ActiveUsers } from "./active-users";

describe("ActiveUsers", () => {
  let findUnique: jest.Mock;
  let users: ActiveUsers;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
    findUnique = jest
      .fn()
      .mockResolvedValue({ role: "MEMBER", disabledAt: null, tokensValidAfter: null });
    users = new ActiveUsers({ user: { findUnique } } as any);
  });

  afterEach(() => jest.useRealTimers());

  it("reads the role, disabled state and token cut-off of the user", async () => {
    await expect(users.accessOf("user-1")).resolves.toEqual({
      role: "MEMBER",
      tokensValidAfter: 0,
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { role: true, disabledAt: true, tokensValidAfter: true },
    });
  });

  it("returns the token cut-off in ms", async () => {
    const cutOff = new Date("2025-12-31T23:00:00Z");
    findUnique.mockResolvedValue({ role: "ADMIN", disabledAt: null, tokensValidAfter: cutOff });
    await expect(users.accessOf("user-1")).resolves.toEqual({
      role: "ADMIN",
      tokensValidAfter: cutOff.getTime(),
    });
  });

  it("caches the answer for ACTIVE_USER_TTL_MS", async () => {
    await users.accessOf("user-1");
    jest.advanceTimersByTime(ACTIVE_USER_TTL_MS - 1);
    await expect(users.accessOf("user-1")).resolves.toMatchObject({ role: "MEMBER" });
    expect(findUnique).toHaveBeenCalledTimes(1);

    findUnique.mockResolvedValue({ role: "ADMIN", disabledAt: null, tokensValidAfter: null });
    jest.advanceTimersByTime(1);
    await expect(users.accessOf("user-1")).resolves.toMatchObject({ role: "ADMIN" });
    expect(findUnique).toHaveBeenCalledTimes(2);
  });

  it("returns a null role and no cut-off for a missing user, and caches that too", async () => {
    findUnique.mockResolvedValue(null);
    await expect(users.accessOf("ghost")).resolves.toEqual({ role: null, tokensValidAfter: 0 });
    await expect(users.accessOf("ghost")).resolves.toMatchObject({
      role: null,
      tokensValidAfter: 0,
    });
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it("returns a null role for a disabled user", async () => {
    findUnique.mockResolvedValue({ role: "ADMIN", disabledAt: new Date(), tokensValidAfter: null });
    await expect(users.accessOf("user-1")).resolves.toMatchObject({ role: null });
  });

  it("keeps one cache entry per user", async () => {
    findUnique.mockResolvedValueOnce({ role: "ADMIN", disabledAt: null, tokensValidAfter: null });
    await expect(users.accessOf("admin")).resolves.toMatchObject({ role: "ADMIN" });
    await expect(users.accessOf("member")).resolves.toMatchObject({ role: "MEMBER" });
    expect(findUnique).toHaveBeenCalledTimes(2);
  });

  it("re-reads the user after forget", async () => {
    await users.accessOf("user-1");
    users.forget("user-1");
    const cutOff = new Date("2026-01-01T00:00:00Z");
    findUnique.mockResolvedValue({ role: "MEMBER", disabledAt: null, tokensValidAfter: cutOff });
    await expect(users.accessOf("user-1")).resolves.toEqual({
      role: "MEMBER",
      tokensValidAfter: cutOff.getTime(),
    });
    expect(findUnique).toHaveBeenCalledTimes(2);
  });
});
